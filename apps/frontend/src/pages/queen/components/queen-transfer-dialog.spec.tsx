import { expect, test } from '@playwright/test';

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

test('moves a queen to a hive picked on the map of another apiary', async ({
  mount,
  page,
}) => {
  let sent: unknown;
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const request = route.request();
      const { pathname, searchParams } = new URL(request.url());
      if (request.method() === 'POST') {
        sent = request.postDataJSON();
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
      const apiaryId = searchParams.get('apiaryId');
      return route.fulfill({
        json: hives.filter(h => !apiaryId || h.apiaryId === apiaryId),
      });
    },
  );
  await mount(STORY, {
    queen: { id: 'queen', name: 'Bella', hiveId: 'here', hiveName: 'Volk 1' },
  });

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

  await expect.poll(() => sent).toMatchObject({ toHiveId: 'there' });
});
