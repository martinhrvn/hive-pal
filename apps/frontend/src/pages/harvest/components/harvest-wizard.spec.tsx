import { expect, type Page, test } from '@playwright/test';

const STORY = 'pages/harvest/components/harvest-wizard/HarvestWizardStory';

const mockApi = async (page: Page) => {
  await page.route('**/api/apiaries', route => route.fulfill({ json: [] }));
  await page.route('**/api/hives**', route =>
    route.fulfill({
      json: [
        { id: 'hive-1', name: 'Treated hive' },
        { id: 'hive-2', name: 'Clean hive' },
      ],
    }),
  );
};

test('warns about a selected hive in withdrawal without blocking', async ({
  page,
  mount,
}) => {
  await mockApi(page);
  let query: URLSearchParams | undefined;
  await page.route('**/api/apiaries/apiary-1/withdrawals**', route => {
    query = new URL(route.request().url()).searchParams;
    return route.fulfill({
      json: [
        {
          hiveId: 'hive-1',
          until: '2099-01-15T12:00:00.000Z',
          product: { id: 'p1', name: 'Test strips' },
        },
      ],
    });
  });
  await mount(STORY);
  await page.getByRole('button', { name: 'Start Harvest' }).click();

  await expect(
    page.getByText('In withdrawal until 01/15/2099 (Test strips)'),
  ).toHaveCount(1);
  // The whole harvest day is checked
  const span =
    Date.parse(query?.get('to') ?? '') - Date.parse(query?.get('from') ?? '');
  expect(span).toBe(24 * 60 * 60 * 1000 - 1);

  const warning = page.getByTestId('withdrawal-warning');
  await page.getByRole('checkbox', { name: 'Clean hive' }).click();
  await expect(warning).toBeHidden();
  await page.getByRole('checkbox', { name: 'Treated hive' }).click();
  await expect(warning).toContainText('Treated hive');
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Start Harvest' }),
  ).toBeEnabled();
});

test('says so when withdrawal periods could not be checked', async ({
  page,
  mount,
}) => {
  await mockApi(page);
  await page.route('**/api/apiaries/apiary-1/withdrawals**', route =>
    route.fulfill({ status: 500, json: {} }),
  );
  await mount(STORY);
  await page.getByRole('button', { name: 'Start Harvest' }).click();
  await expect(
    page.getByText('Withdrawal periods could not be checked'),
  ).toBeVisible();
});

test('offers to add a hive when the apiary has none', async ({
  page,
  mount,
}) => {
  await page.route('**/api/apiaries', route => route.fulfill({ json: [] }));
  await page.route('**/api/hives**', route => route.fulfill({ json: [] }));
  await page.route('**/api/apiaries/apiary-1/withdrawals**', route =>
    route.fulfill({ json: [] }),
  );
  await mount(STORY);
  await page.getByRole('button', { name: 'Start Harvest' }).click();
  await expect(page.getByRole('link', { name: 'New Hive' })).toHaveAttribute(
    'href',
    '/hives/create',
  );
});
