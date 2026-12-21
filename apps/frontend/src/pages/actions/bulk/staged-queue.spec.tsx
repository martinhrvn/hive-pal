import { expect, test } from '@playwright/test';

const STORY = 'pages/actions/bulk/staged-queue/Queue';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/feed-types**', route => route.fulfill({ json: [] }));
});

test('editing a staged feeding keeps its feed type and v2 fields', async ({
  page,
  mount,
}) => {
  await mount(STORY);

  await page.getByRole('button', { name: 'Edit' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save Changes' }).click();

  await expect
    .poll(() => page.evaluate(() => window.__stagedUpdates))
    .toEqual([
      expect.objectContaining({
        type: 'FEEDING',
        feedTypeId: 'SYRUP_1_1',
        enteredAmount: 2,
        enteredUnit: 'l',
      }),
    ]);
});

test('a staged note opens prefilled', async ({ page, mount }) => {
  await mount(STORY);

  await page.getByRole('button', { name: 'Edit' }).nth(1).click();
  await expect(page.getByLabel('Note Content')).toHaveValue('Check the queen');
});

test('types without an editor have no Edit button', async ({ page, mount }) => {
  await mount(STORY);

  // Feeding and note are editable; the box change is not.
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(2);
});
