import { expect, type Page, test } from '@playwright/test';

const STORY = 'pages/harvest/components/harvest-traceability-card';

/** Answers saves with `status` and collects what was sent. */
const mockSave = async (page: Page, status = 200) => {
  const bodies: unknown[] = [];
  await page.route('**/api/harvests/*/traceability', route => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill({ status, json: {} });
  });
  return bodies;
};

const edit = (page: Page) => page.getByRole('button', { name: 'Edit' }).click();
const save = (page: Page) => page.getByRole('button', { name: 'Save' }).click();

test.describe('west of UTC', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });

  test('shows the best-before day that was entered', async ({
    page,
    mount,
  }) => {
    await mount(`${STORY}/Completed`);
    await expect(page.getByText('06/30/2028')).toBeVisible();
    await edit(page);
    await expect(page.getByLabel('Best before')).toHaveValue('2028-06-30');
  });
});

test('edits a completed harvest', async ({ page, mount }) => {
  const bodies = await mockSave(page);
  await mount(`${STORY}/Completed`);
  await edit(page);
  await page.getByLabel('Lot number').fill('L-2');
  await save(page);

  await expect(page.getByLabel('Lot number')).toBeHidden();
  expect(bodies).toEqual([
    {
      lotNumber: 'L-2',
      moisture: 17.8,
      honeyType: 'Linden',
      bestBefore: '2028-06-30',
    },
  ]);
});

test('sends null for cleared fields', async ({ page, mount }) => {
  const bodies = await mockSave(page);
  await mount(`${STORY}/Completed`);
  await edit(page);
  await page.getByLabel('Moisture (%)').fill('');
  await page.getByLabel('Best before').fill('');
  await save(page);

  await expect(page.getByLabel('Lot number')).toBeHidden();
  expect(bodies).toEqual([
    { lotNumber: 'L-1', moisture: null, honeyType: 'Linden', bestBefore: null },
  ]);
});

test('blocks moisture over 100', async ({ page, mount }) => {
  const bodies = await mockSave(page);
  await mount(`${STORY}/Completed`);
  await edit(page);
  await page.getByLabel('Moisture (%)').fill('101');
  await save(page);

  await expect(page.getByText('Enter a value from 0 to 100')).toBeVisible();
  expect(bodies).toEqual([]);
});

test('accepts a decimal comma in moisture', async ({ page, mount }) => {
  const bodies = await mockSave(page);
  await mount(`${STORY}/Empty`);
  await edit(page);
  await page.getByLabel('Moisture (%)').pressSequentially('17,8');
  await save(page);

  await expect(page.getByLabel('Lot number')).toBeHidden();
  expect(bodies).toEqual([
    { lotNumber: null, moisture: 17.8, honeyType: null, bestBefore: null },
  ]);
});

test('does not clear moisture when the text is not a number', async ({
  page,
  mount,
}) => {
  const bodies = await mockSave(page);
  await mount(`${STORY}/Completed`);
  await edit(page);
  await page.getByLabel('Moisture (%)').fill('');
  await page.getByLabel('Moisture (%)').pressSequentially('17e');
  await save(page);

  await expect(page.getByText('Enter a value from 0 to 100')).toBeVisible();
  expect(bodies).toEqual([]);
});

test('keeps the form open when saving fails', async ({ page, mount }) => {
  await mockSave(page, 500);
  await mount(`${STORY}/Completed`);
  await edit(page);
  await page.getByLabel('Lot number').fill('L-2');
  await save(page);

  await expect(page.getByText('Failed to save traceability')).toBeVisible();
  await expect(page.getByLabel('Lot number')).toHaveValue('L-2');
});

test('drops unsaved changes on cancel', async ({ page, mount }) => {
  await mount(`${STORY}/Completed`);
  await edit(page);
  await page.getByLabel('Lot number').fill('L-2');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await edit(page);
  await expect(page.getByLabel('Lot number')).toHaveValue('L-1');
});

test('shows empty fields as not set', async ({ page, mount }) => {
  await mount(`${STORY}/Empty`);
  await expect(page.getByText('Not set')).toHaveCount(4);
});

test('links to the lot', async ({ page, mount }) => {
  await mount(`${STORY}/Completed`);
  await expect(page.getByRole('link', { name: 'L-1' })).toHaveAttribute(
    'href',
    '/harvests/lots/33333333-3333-4333-8333-333333333333',
  );
});

test('generates a lot', async ({ page, mount }) => {
  const bodies: unknown[] = [];
  await page.route('**/api/harvests/*/lot', route => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill({ json: { lotNumber: 'L2026-001' } });
  });
  await mount(`${STORY}/Empty`);
  await page.getByRole('button', { name: 'Generate' }).click();
  await expect(page.getByText('Lot L2026-001 created')).toBeVisible();
  expect(bodies).toEqual([{ timeZone: expect.any(String) }]);
});

test('viewers cannot generate a lot', async ({ page, mount }) => {
  await mount(`${STORY}/Empty`, { canEdit: false });
  await expect(page.getByText('Not set')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Generate' })).toBeHidden();
});
