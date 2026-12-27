import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const STORY = 'pages/hive/hive-detail-page/split/split-wizard';
const HIVE_ID = '22222222-2222-4222-8222-222222222222';
const APIARY_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_APIARY_ID = '88888888-8888-4888-8888-888888888888';
const boxId = (position: number) =>
  `00000000-0000-4000-8000-00000000000${position}`;

// Mocks the API and captures the split request.
async function mockApi(page: Page) {
  const splitCalls: { url: string; body: Record<string, unknown> }[] = [];
  // Match only real API calls: a '**/api/**' glob would also intercept vite
  // module requests such as /src/api/hooks/... and break the gallery load.
  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith('/split')) {
        splitCalls.push({
          url: pathname,
          body: route.request().postDataJSON(),
        });
        return route.fulfill({
          json: {
            splitId: '66666666-6666-4666-8666-666666666666',
            sourceHiveId: HIVE_ID,
            newHiveId: '77777777-7777-4777-8777-777777777777',
          },
        });
      }
      if (pathname === '/api/apiaries') {
        return route.fulfill({
          json: {
            pendingMemberships: 0,
            apiaries: [
              { id: APIARY_ID, name: 'Home' },
              { id: OTHER_APIARY_ID, name: 'Forest' },
            ],
          },
        });
      }
      return route.fulfill({ json: [] });
    },
  );
  return splitCalls;
}

const next = (page: Page) => page.getByRole('button', { name: 'Next' }).click();
const inNewHive = (page: Page) => page.getByLabel('Frames in the new hive');
const more = (page: Page) => page.getByRole('button', { name: 'More frames' });
const fewer = (page: Page) =>
  page.getByRole('button', { name: 'Fewer frames' });

const pickQueenSource = async (page: Page, name: string) => {
  await page.getByLabel(/get a queen from/).click();
  await page.getByRole('option', { name }).click();
};

test('adding a frame to the new hive takes it out of the old one', async ({
  mount,
  page,
}) => {
  const calls = await mockApi(page);
  await mount(`${STORY}/Default`);

  // Opens with 3 of the 10 frames in the new hive.
  await expect(inNewHive(page)).toHaveText('3');
  await expect(page.getByText('7/12')).toBeVisible();
  await more(page).click();
  await expect(page.getByText('6/12')).toBeVisible();
  await expect(page.getByText('4/12')).toBeVisible();

  // The suggested name follows the date.
  await page.getByLabel('Date of split').fill('2026-07-14');
  await expect(page.getByLabel('Name of the new hive')).toHaveValue(
    'Volk 7 · Split 2026-07-14',
  );
  await page.getByLabel('Name of the new hive').fill('Volk 8');
  await next(page); // -> Queen
  await expect(page.getByText('Blue 7')).toBeVisible();
  await next(page); // -> Details
  await expect(page.getByLabel('Check the queen after (days)')).toHaveValue(
    '24',
  );
  await page.getByLabel('Notes').fill('2 brood, 2 food');
  await next(page); // -> Confirm

  await expect(page.getByText('07/14/2026')).toBeVisible();
  await expect(page.getByText('10 → 6 frames')).toBeVisible();
  await expect(page.getByText('4 frames', { exact: true })).toBeVisible();
  await expect(page.getByText('Stays in Volk 7')).toBeVisible();
  await expect(page.getByText('08/07/2026')).toBeVisible();

  await page.getByRole('button', { name: 'Split colony' }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0].url).toBe(`/api/hives/${HIVE_ID}/split`);
  expect(calls[0].body).toMatchObject({
    newHiveName: 'Volk 8',
    apiaryId: APIARY_ID,
    framesMoved: [{ boxId: boxId(0), count: 4 }],
    queenDisposition: 'STAYED_WITH_SOURCE',
    queenSource: 'RAISES_OWN',
    followUpDays: 24,
    notes: '2 brood, 2 food',
  });
});

test('takes frames from the selected box and puts them back', async ({
  mount,
  page,
}) => {
  const calls = await mockApi(page);
  await mount(`${STORY}/TwoBroodBoxes`);

  const lower = page.getByRole('button', { name: 'Take frames from box 1' });
  const upper = page.getByRole('button', { name: 'Take frames from box 2' });
  await expect(lower).toHaveAttribute('aria-pressed', 'true');
  // The honey super is only drawn.
  await expect(
    page.getByRole('button', { name: /^Take frames from box/ }),
  ).toHaveCount(2);

  await upper.click();
  // Nothing was taken from the upper box yet: − still gives a frame back.
  await fewer(page).click();
  await expect(lower).toContainText('8/10');
  await more(page).click();
  await more(page).click();
  await expect(upper).toContainText('8/10');
  await expect(inNewHive(page)).toHaveText('4');

  await next(page);
  await next(page);
  await next(page);
  await page.getByRole('button', { name: 'Split colony' }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0].body.framesMoved).toEqual([
    { boxId: boxId(0), count: 2 },
    { boxId: boxId(1), count: 2 },
  ]);
});

test('stops at the capacity of the new box and at zero frames', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(`${STORY}/TwoBroodBoxes`);

  await page.getByRole('button', { name: 'Take frames from box 2' }).click();
  for (let i = 0; i < 7; i++) await more(page).click();
  await expect(inNewHive(page)).toHaveText('10');
  await expect(more(page)).toBeDisabled();

  for (let i = 0; i < 10; i++) await fewer(page).click();
  await expect(inNewHive(page)).toHaveText('0');
  await expect(fewer(page)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('does not mix frame sizes', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/MixedFrameSizes`);

  const other = page.getByRole('button', { name: 'Take frames from box 2' });
  await expect(other).toBeDisabled();
  await expect(page.getByText(/different frame size/)).toBeVisible();

  // With nothing taken yet, any box can be the source.
  for (let i = 0; i < 3; i++) await fewer(page).click();
  await other.click();
  await more(page).click();
  await expect(other).toContainText('9/10');
});

test('the queen source sets the reminder and the queen details', async ({
  mount,
  page,
}) => {
  const calls = await mockApi(page);
  await mount(`${STORY}/Default`);
  await next(page); // -> Queen

  await page.getByRole('button', { name: /^Moves to the new hive/ }).click();
  await expect(
    page.getByText('Where does Volk 7 get a queen from?'),
  ).toBeVisible();

  await pickQueenSource(page, 'Mated queen');
  await page.getByLabel('Year').fill('20');
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByLabel('Year').fill('2025');
  await next(page); // -> Details
  const followUp = page.getByLabel('Check the queen after (days)');
  await expect(followUp).toHaveValue('7');

  await page.getByRole('button', { name: 'Back' }).click();
  await pickQueenSource(page, 'Queen cell');
  await page.getByLabel(/Queen cell capped on/).fill('2026-07-10');
  await next(page);
  await expect(followUp).toHaveValue('18');

  // Once edited, it no longer follows the queen source.
  await followUp.fill('20');
  await page.getByRole('button', { name: 'Back' }).click();
  await pickQueenSource(page, 'Virgin queen');
  await pickQueenSource(page, 'Queen cell');
  await next(page);
  await expect(followUp).toHaveValue('20');

  await next(page); // -> Confirm
  await page.getByRole('button', { name: 'Split colony' }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0].body).toMatchObject({
    queenDisposition: 'MOVED_TO_NEW',
    queenSource: 'QUEEN_CELL',
    followUpDays: 20,
  });
  expect(calls[0].body.newQueen).toEqual({
    cellCappedAt: expect.stringMatching(/^2026-07-10T/),
  });
});

test('the new hive can go to another apiary', async ({ mount, page }) => {
  const calls = await mockApi(page);
  await mount(`${STORY}/Default`);

  await expect(page.getByLabel('Apiary')).toHaveText('Home (current)');
  await page.getByLabel('Apiary').click();
  await page.getByRole('option', { name: 'Forest' }).click();
  await next(page);
  await next(page);
  await next(page);
  await expect(page.getByText('Forest')).toBeVisible();
  await page.getByRole('button', { name: 'Split colony' }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0].body.apiaryId).toBe(OTHER_APIARY_ID);
});

test('a hive without a brood box cannot be split', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/NoBroodBox`);
  await expect(
    page.getByText(/no brood box to take frames from/),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
});
