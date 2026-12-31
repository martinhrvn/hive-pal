import { expect, test, type Page } from '@playwright/test';

const STORY = 'pages/hive/hive-detail-page/colony-fact/ColonyFactStory';

const inspection = (
  id: string,
  date: string,
  status: string,
  observations: Record<string, unknown>,
) => ({ id, hiveId: 'hive-1', date, status, observations, actions: [] });

const miteCount = (details: Record<string, unknown>) => ({
  id: 'count-1',
  hiveId: 'hive-1',
  inspectionId: null,
  harvestId: null,
  type: 'VARROA_COUNT',
  date: new Date().toISOString(),
  details: { type: 'VARROA_COUNT', ...details },
});

const mockApi = async (
  page: Page,
  {
    inspections = [],
    actions = [],
  }: { inspections?: unknown[]; actions?: unknown[] },
) => {
  await page.route('**/api/hives/hive-1', route =>
    route.fulfill({ json: { id: 'hive-1', apiaryId: 'apiary-1' } }),
  );
  await page.route('**/api/apiaries**', route => route.fulfill({ json: [] }));
  await page.route('**/api/inspections**', route =>
    route.fulfill({ json: inspections }),
  );
  await page.route('**/api/actions**', route =>
    route.fulfill({ json: actions }),
  );
};

/** The value shown above a label. */
const stat = (page: Page, label: string) =>
  page
    .locator('dl > div')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('dd');

test('shows the calculated scores when the hive has them', async ({
  page,
  mount,
}) => {
  await mockApi(page, {
    inspections: [
      inspection('i1', '2026-05-01T10:00:00.000Z', 'COMPLETED', {
        strength: 3,
        honeyStores: 2,
      }),
    ],
  });
  await mount(STORY, {
    hiveScore: { populationScore: 7.54, storesScore: 5, queenScore: 9 },
  });

  await expect(page.getByText('Colony (scores out of 10)')).toBeVisible();
  await expect(stat(page, 'Strength')).toHaveText('7.5');
  await expect(stat(page, 'Queen')).toHaveText('9');
  await expect(stat(page, 'Stores')).toHaveText('5');
});

test('falls back to the last completed inspection', async ({ page, mount }) => {
  await mockApi(page, {
    inspections: [
      inspection('i3', '2026-05-20T10:00:00.000Z', 'SCHEDULED', {
        strength: 1,
      }),
      inspection('i2', '2026-05-10T10:00:00.000Z', 'COMPLETED', {
        strength: 6,
        honeyStores: 4,
        queenSeen: false,
      }),
      inspection('i1', '2026-05-01T10:00:00.000Z', 'COMPLETED', {
        strength: 3,
        honeyStores: 8,
        queenSeen: true,
      }),
    ],
  });
  await mount(STORY);

  await expect(stat(page, 'Strength')).toHaveText('6');
  await expect(stat(page, 'Queen')).toHaveText('Queen not seen');
  await expect(stat(page, 'Stores')).toHaveText('4');
});

test('shows dashes for a hive without any records', async ({ page, mount }) => {
  await mockApi(page, {});
  await mount(STORY);

  for (const label of ['Strength', 'Queen', 'Stores', 'Mites']) {
    await expect(stat(page, label)).toHaveText('—');
  }
});

test('judges a mite wash against the treatment threshold', async ({
  page,
  mount,
}) => {
  await mockApi(page, {
    actions: [
      miteCount({ method: 'ALCOHOL_WASH', mites: 30, sampleSize: 300 }),
    ],
  });
  await mount(STORY);

  await expect(stat(page, 'Mites')).toContainText('10%');
  await expect(stat(page, 'Mites')).toHaveClass(/text-destructive-foreground/);
});

test('shows a natural drop in mites per day', async ({ page, mount }) => {
  await mockApi(page, {
    actions: [miteCount({ method: 'NATURAL_DROP', mites: 6, days: 3 })],
  });
  await mount(STORY);

  await expect(stat(page, 'Mites/day')).toContainText('2');
  await expect(stat(page, 'Mites/day')).not.toContainText('%');
});
