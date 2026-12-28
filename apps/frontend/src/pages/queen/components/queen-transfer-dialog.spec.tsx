import { expect, test, type Page } from '@playwright/test';

const STORY = 'pages/queen/components/queen-transfer-dialog/OpenTransferDialog';

const hives = [
  { id: 'here', name: 'Volk 1', apiaryId: 'home' },
  { id: 'there', name: 'Volk 2', apiaryId: 'forest' },
  // Far enough away that the map is wider than the dialog
  { id: 'far', name: 'Volk 3', apiaryId: 'forest', positionCol: 8 },
].map(hive => ({
  status: 'ACTIVE',
  boxes: [],
  alerts: [],
  positionRow: 0,
  positionCol: 0,
  ...hive,
}));

const queen = {
  id: 'queen',
  name: 'Bella',
  hiveId: 'here',
  hiveName: 'Volk 1',
};
const movements = [
  {
    id: 'm2',
    fromHiveId: 'far',
    fromHiveName: 'Volk 3',
    toHiveId: 'here',
    toHiveName: 'Volk 1',
    movedAt: new Date().toISOString(),
  },
  {
    id: 'm1',
    fromHiveId: null,
    fromHiveName: null,
    toHiveId: 'far',
    toHiveName: 'Volk 3',
    movedAt: '2020-01-01T10:00:00.000Z',
  },
];

async function mockApi(page: Page, historyReady?: Promise<void>) {
  const sent: unknown[] = [];
  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      const request = route.request();
      const { pathname, searchParams } = new URL(request.url());
      if (request.method() === 'POST') {
        sent.push(request.postDataJSON());
        return route.fulfill({ json: {} });
      }
      if (pathname === '/api/apiaries') {
        return route.fulfill({
          json: {
            apiaries: [
              { id: 'home', name: 'Home', role: 'OWNER', settings: {} },
              { id: 'forest', name: 'Forest', role: 'OWNER', settings: {} },
            ],
            pendingMemberships: 0,
          },
        });
      }
      if (pathname === '/api/queens/queen/history') {
        await historyReady;
        return route.fulfill({ json: { movements } });
      }
      const apiaryId = searchParams.get('apiaryId');
      return route.fulfill({
        json: hives.filter(h => !apiaryId || h.apiaryId === apiaryId),
      });
    },
  );
  return sent;
}

test('moves a queen to a hive picked on the map of another apiary', async ({
  mount,
  page,
}) => {
  const sent = await mockApi(page);
  await mount(STORY, { queen });

  const field = page.getByRole('combobox', { name: 'Move to hive' });
  await expect(field).toHaveText('Remove from hive');
  await field.click();
  await page.getByRole('button', { name: 'Show the map of Forest' }).click();
  await page.getByRole('button', { name: 'Volk 2' }).click();
  await expect(field).toContainText('Volk 2');

  // The wide map doesn't stretch the dialog
  const overflow = await page
    .getByRole('dialog')
    .evaluate(dialog => dialog.scrollWidth - dialog.clientWidth);
  expect(overflow).toBe(0);
  await page.getByRole('button', { name: 'Transfer queen' }).click();

  await expect
    .poll(() => sent)
    .toEqual([expect.objectContaining({ toHiveId: 'there' })]);
});

test('adds a move from the past to her history only', async ({
  mount,
  page,
}) => {
  const sent = await mockApi(page);
  await mount(STORY, { queen });

  await page.getByRole('button', { name: 'Transfer date' }).click();
  await page.getByRole('button', { name: /previous month/i }).click();
  await page.getByRole('button', { name: / 15th,/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText(/added to her history only/)).toBeVisible();

  const field = page.getByRole('combobox', { name: 'Move to hive' });
  const submit = page.getByRole('button', { name: 'Add to history' });
  await field.click();
  await page.getByRole('option', { name: 'Volk 1' }).click();
  await expect(page.getByText(/already recorded on/)).toBeVisible();
  await expect(submit).toBeDisabled();

  await field.click();
  await page.getByRole('option', { name: 'Volk 2' }).click();
  await submit.click();
  await expect
    .poll(() => sent)
    .toEqual([expect.objectContaining({ toHiveId: 'there' })]);
});

test('waits for her history before a move can be saved', async ({
  mount,
  page,
}) => {
  let showHistory = () => {};
  await mockApi(page, new Promise(resolve => (showHistory = resolve)));
  await mount(STORY, { queen });

  const field = page.getByRole('combobox', { name: 'Move to hive' });
  await field.click();
  await page.getByRole('option', { name: 'Volk 2' }).click();
  const submit = page.getByRole('button', { name: 'Transfer queen' });
  await expect(submit).toBeDisabled();
  await expect(page.getByText(/In Volk 1 since/)).toHaveCount(0);

  showHistory();
  await expect(submit).toBeEnabled();
});
