import { expect, test } from '@playwright/test';

const STORY = 'pages/reports/components/tables/harvest-table';

test('lists harvests with their traceability, newest first', async ({
  page,
  mount,
}) => {
  await mount(`${STORY}/WithHarvests`);
  await expect(page.getByRole('row').nth(1).getByRole('cell')).toHaveText([
    '07/01/2026',
    '12.5 kg',
    'L-1',
    '0%',
    'Linden',
    '06/30/2028',
  ]);
});

test('marks missing values', async ({ page, mount }) => {
  await mount(`${STORY}/WithHarvests`);
  await expect(page.getByRole('row').nth(2).getByRole('cell')).toHaveText([
    '06/01/2026',
    '—',
    '—',
    '—',
    '—',
    '—',
  ]);
});

test('says so when there are no harvests', async ({ page, mount }) => {
  await mount(`${STORY}/NoHarvests`);
  await expect(
    page.getByText('No completed harvests in this period.'),
  ).toBeVisible();
});
