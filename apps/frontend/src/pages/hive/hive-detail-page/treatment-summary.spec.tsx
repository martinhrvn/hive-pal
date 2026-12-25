import { expect, test } from '@playwright/test';

const STORY =
  'pages/hive/hive-detail-page/treatment-summary/TreatmentSummaryStory';

const SUMMARY = {
  hiveId: 'hive-1',
  from: null,
  to: null,
  ingredientTotals: [
    {
      activeIngredientId: 'i1',
      key: 'thymol',
      name: 'Thymol',
      totalMg: 12500,
      incompleteCount: 2,
    },
  ],
  withdrawal: {
    inWithdrawal: true,
    until: '2099-01-15T12:00:00.000Z',
    product: { id: 'p1', name: 'Apiguard' },
  },
};

test('reports a failed request and recovers on retry', async ({
  page,
  mount,
}) => {
  let fail = true;
  await page.route('**/api/hives/hive-1/treatment-summary**', route =>
    fail
      ? route.fulfill({ status: 500, json: {} })
      : route.fulfill({ json: SUMMARY }),
  );
  await mount(STORY);
  await expect(page.getByText('Treatments could not be loaded')).toBeVisible();
  await expect(page.getByText('No treatments')).toBeHidden();

  fail = false;
  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect(page.getByText('12.50 g')).toBeVisible();
  await expect(page.getByTestId('withdrawal-active')).toHaveText(
    'In withdrawal until 01/15/2099 (Apiguard)',
  );
  // Readable without hovering an icon
  await expect(
    page.getByText('2 treatment(s) could not be converted'),
  ).toBeVisible();
});
