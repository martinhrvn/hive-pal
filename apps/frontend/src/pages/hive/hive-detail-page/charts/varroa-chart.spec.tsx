import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'UTC' });

const count = (
  id: string,
  date: string,
  method: string,
  mites: number,
  extra: { sampleSize?: number; days?: number },
) => ({
  id,
  hiveId: 'hive-1',
  inspectionId: null,
  harvestId: null,
  type: 'VARROA_COUNT',
  date,
  details: { type: 'VARROA_COUNT', method, mites, ...extra },
});

const treatment = (id: string, date: string, duration?: string) => ({
  id,
  hiveId: 'hive-1',
  inspectionId: null,
  harvestId: null,
  type: 'TREATMENT',
  date,
  details: {
    type: 'TREATMENT',
    product: 'Formic Pro',
    unit: 'pcs',
    quantity: 2,
    duration,
  },
});

const mockActions = async (page: Page, actions: unknown[]) => {
  await page.route('**/api/actions**', route =>
    route.fulfill({ json: actions }),
  );
};

test.describe('Varroa chart (#349)', () => {
  test('plots % infestation with treatments and the threshold', async ({
    page,
    mount,
  }) => {
    await mockActions(page, [
      count('c1', '2026-06-01T10:00:00.000Z', 'ALCOHOL_WASH', 3, {
        sampleSize: 300,
      }),
      count('c2', '2026-07-10T10:00:00.000Z', 'ALCOHOL_WASH', 8, {
        sampleSize: 300,
      }),
      count('c3', '2026-08-05T10:00:00.000Z', 'SUGAR_ROLL', 12, {
        sampleSize: 300,
      }),
      treatment('t1', '2026-08-08T10:00:00.000Z', '14 days'),
      count('c4', '2026-09-01T10:00:00.000Z', 'ALCOHOL_WASH', 2, {
        sampleSize: 300,
      }),
      treatment('t2', '2026-12-10T10:00:00.000Z'),
      count('c5', '2026-12-15T10:00:00.000Z', 'ALCOHOL_WASH', 1, {
        sampleSize: 300,
      }),
    ]);
    await mount('pages/hive/hive-detail-page/charts/varroa-chart/AllTime');

    const chart = page.getByTestId('varroa-chart');
    await expect(chart).toBeVisible();
    await expect(chart.getByText('3% treatment threshold')).toBeVisible();
    await expect(chart.getByText('Formic Pro')).toHaveCount(2);
    // A single unit: no toggle.
    await expect(page.getByRole('tab')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/varroa-chart-percent.png' });
  });

  test('switches between % infestation and mites/day', async ({
    page,
    mount,
  }) => {
    await mockActions(page, [
      count('c1', '2026-07-01T10:00:00.000Z', 'NATURAL_DROP', 9, { days: 3 }),
      count('c2', '2026-07-20T10:00:00.000Z', 'NATURAL_DROP', 30, { days: 3 }),
      count('c3', '2026-07-25T10:00:00.000Z', 'ALCOHOL_WASH', 6, {
        sampleSize: 300,
      }),
    ]);
    await mount('pages/hive/hive-detail-page/charts/varroa-chart/AllTime');

    // Defaults to the unit of the latest count.
    await expect(
      page.getByRole('tab', { name: '% infestation' }),
    ).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Mites/day' }).click();
    await expect(page.getByText('3% treatment threshold')).toHaveCount(0);
    await expect(
      page.getByText('10 mites/day treatment threshold'),
    ).toBeVisible();
    await expect(page.getByTestId('varroa-chart')).toContainText(
      'Mites per day',
    );
  });

  test('marks efficacy, non-chemical measures and the apiary threshold', async ({
    page,
    mount,
  }) => {
    await page.route('**/api/hives/hive-1', route =>
      route.fulfill({ json: { id: 'hive-1', apiaryId: 'apiary-1' } }),
    );
    await page.route('**/api/apiaries', route =>
      route.fulfill({
        json: {
          apiaries: [
            {
              id: 'apiary-1',
              name: 'Home',
              settings: { varroa: { thresholdPercent: 2 } },
            },
          ],
        },
      }),
    );
    const formic = treatment('t1', '2026-08-08T10:00:00.000Z', '14 days');
    await mockActions(page, [
      count('c1', '2026-06-01T10:00:00.000Z', 'ALCOHOL_WASH', 3, {
        sampleSize: 300,
      }),
      {
        ...formic,
        id: 'm1',
        type: 'VARROA_CONTROL',
        date: '2026-06-10T10:00:00.000Z',
        details: { type: 'VARROA_CONTROL', method: 'BROOD_BREAK', days: 25 },
      },
      {
        ...formic,
        details: { ...formic.details, miteCountBefore: 20, miteCountAfter: 3 },
      },
      count('c2', '2026-09-01T10:00:00.000Z', 'ALCOHOL_WASH', 2, {
        sampleSize: 300,
      }),
    ]);
    await mount('pages/hive/hive-detail-page/charts/varroa-chart/AllTime');

    const chart = page.getByTestId('varroa-chart');
    await expect(chart.getByText('2% treatment threshold')).toBeVisible();
    await expect(chart.getByText('Formic Pro · 85% efficacy')).toBeVisible();
    await expect(chart.getByText('Brood break / queen caging')).toBeVisible();
    await page.screenshot({ path: 'test-results/varroa-chart-measures.png' });
  });

  test('renders nothing without varroa counts', async ({ page, mount }) => {
    await mockActions(page, [treatment('t1', '2026-08-08T10:00:00.000Z')]);
    await mount('pages/hive/hive-detail-page/charts/varroa-chart/AllTime');
    await expect(page.getByTestId('varroa-chart')).toHaveCount(0);
  });
});
