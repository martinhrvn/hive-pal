import { expect, test, type Page } from '@playwright/test';

const STORY = 'pages/queen/components/detail/queen-timeline/Timeline';

type Side = { id?: string | null; hive: string; apiary?: string | null };
const side = (prefix: 'from' | 'to', place: Side | null) => ({
  [`${prefix}HiveId`]: place ? (place.id ?? null) : null,
  [`${prefix}HiveName`]: place?.hive ?? null,
  [`${prefix}ApiaryId`]: place ? `apiary-${place.apiary}` : null,
  [`${prefix}ApiaryName`]: place?.apiary ?? null,
  [`${prefix}ApiaryHidden`]: place?.apiary === null,
});
const move = (
  id: string,
  day: string,
  from: Side | null,
  to: Side | null,
  extra: object = {},
) => ({
  id,
  queenId: 'queen',
  ...side('from', from),
  ...side('to', to),
  movedAt: `2026-${day}T10:00:00.000Z`,
  reason: null,
  notes: null,
  isLinked: false,
  ...extra,
});

const home1 = { id: 'h1', hive: 'Volk 1', apiary: 'Home' };
const home2 = { id: 'h2', hive: 'Volk 2', apiary: 'Home' };
const deleted = { hive: 'Old box', apiary: 'Forest' };
const foreign = { id: 'x1', hive: 'Friend 1', apiary: null };

const queen = {
  id: 'queen',
  name: 'Bella',
  status: 'ACTIVE',
  hiveId: 'h1',
  hiveName: 'Volk 1',
  apiaryId: 'apiary-Home',
  installedAt: '2026-08-01T10:00:00.000Z',
  movements: [
    move('m5', '08-01', foreign, home1, {
      reason: 'Current hive (move was not recorded)',
    }),
    move('m4', '07-01', deleted, foreign),
    move('m3', '06-01', home2, deleted, { notes: 'Weak colony' }),
    move('m2', '05-01', home1, home2, {
      reason: 'Colony split',
      isLinked: true,
    }),
    move('m1', '04-01', null, home1, { reason: 'Initial installation' }),
  ],
};

async function mockApi(page: Page, status = 200) {
  const sent: { method: string; path: string; body: unknown }[] = [];
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.method() !== 'GET') {
        sent.push({
          method: request.method(),
          path: pathname,
          body: request.postDataJSON(),
        });
        return route.fulfill({ status, json: {} });
      }
      if (pathname === '/api/apiaries') {
        return route.fulfill({
          json: {
            apiaries: [
              { id: 'home', name: 'Home', role: 'OWNER', settings: {} },
            ],
            pendingMemberships: 0,
          },
        });
      }
      return route.fulfill({
        json: ['1', '2', '3'].map(n => ({
          id: `h${n}`,
          name: `Volk ${n}`,
          apiaryId: 'home',
          status: 'ACTIVE',
          boxes: [],
          alerts: [],
        })),
      });
    },
  );
  return sent;
}

test('shows where she lived, latest first', async ({ mount, page }) => {
  await mockApi(page);
  await mount(STORY, { queen });
  const stays = page.getByRole('listitem');
  await expect(stays).toHaveCount(5);

  await expect(stays.nth(0)).toContainText('Volk 1');
  await expect(stays.nth(0)).toContainText('Since');
  await expect(stays.nth(0)).toContainText('Check hive and date');
  await expect(stays.nth(0)).toContainText('From another apiary');

  // An apiary she can't be followed to has no name and no link
  await expect(stays.nth(1)).toContainText('Another apiary');
  await expect(stays.nth(1).getByRole('link')).toHaveCount(0);

  // A deleted hive keeps its name
  await expect(stays.nth(2)).toContainText('Old box');
  await expect(stays.nth(2).getByRole('link')).toHaveCount(0);
  await expect(stays.nth(2)).toContainText('30 days');
  await expect(stays.nth(2)).toContainText('Weak colony');

  await expect(stays.nth(3)).toContainText('Colony split');
  await expect(stays.nth(3)).not.toContainText('From another apiary');
  await expect(stays.nth(4).getByRole('link')).toHaveAttribute(
    'href',
    '/hives/h1',
  );
});

test('is read-only for viewers', async ({ mount, page }) => {
  await mockApi(page);
  await mount(STORY, { queen, canEdit: false });
  await expect(page.getByRole('listitem')).toHaveCount(5);
  await expect(page.getByRole('button')).toHaveCount(0);
});

const openAction = async (page: Page, stay: number, action: string) => {
  await page.getByRole('listitem').nth(stay).getByRole('button').click();
  await page.getByRole('menuitem', { name: action }).click();
};

test('edits a move, sending only what changed', async ({ mount, page }) => {
  const sent = await mockApi(page);
  await mount(STORY, { queen });
  await openAction(page, 2, 'Edit');

  // The deleted hive can't be selected, but isn't mistaken for "no hive"
  const field = page.getByRole('combobox', { name: 'Move to hive' });
  await expect(field).toHaveText('Old box');
  await page.getByLabel('Notes (optional)').fill('Strong\nagain');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => sent)
    .toEqual([
      {
        method: 'PATCH',
        path: '/api/queens/queen/movements/m3',
        body: { notes: 'Strong\nagain' },
      },
    ]);
});

test('confirms a move the app added by saving it', async ({ mount, page }) => {
  const sent = await mockApi(page);
  await mount(STORY, { queen });
  await openAction(page, 0, 'Edit');
  await expect(page.getByLabel('Reason (optional)')).toHaveValue('');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => sent.map(({ body }) => body))
    .toEqual([{ reason: null, notes: null }]);
});

test('stops a move to the hive she was in already', async ({ mount, page }) => {
  await mockApi(page);
  await mount(STORY, { queen });
  await openAction(page, 2, 'Edit');
  await page.getByRole('combobox', { name: 'Move to hive' }).click();
  await page.getByRole('option', { name: 'Volk 2' }).click();
  await expect(
    page.getByText('She is already in this hive on that date.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('leaves the hive and date of a split to the split', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { queen });
  await page.getByRole('listitem').nth(3).getByRole('button').click();
  await expect(page.getByRole('menuitem')).toHaveText(['Edit']);
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByText(/A split or combine made this/)).toBeVisible();
  await expect(page.getByRole('combobox')).toHaveCount(0);
});

test('deletes the latest move and says where she goes', async ({
  mount,
  page,
}) => {
  const sent = await mockApi(page);
  await mount(STORY, { queen });
  await openAction(page, 0, 'Delete');
  await expect(page.getByText(/goes back to Friend 1/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect
    .poll(() => sent.map(({ method, path }) => [method, path]))
    .toEqual([['DELETE', '/api/queens/queen/movements/m5']]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('keeps the dialog open when the hive has another queen', async ({
  mount,
  page,
}) => {
  await mockApi(page, 409);
  await mount(STORY, { queen });
  await openAction(page, 0, 'Delete');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Delete' })).toBeEnabled();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('offers a transfer when there are no moves yet', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { queen: { ...queen, movements: [] } });
  await expect(page.getByText('No movements yet')).toBeVisible();
  await expect(page.getByRole('button')).toHaveText(['Transfer Queen']);
});
