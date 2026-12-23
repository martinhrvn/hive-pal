import { expect, test } from '@playwright/test';

const apiary = {
  id: 'apiary-1',
  name: 'Home',
  role: 'OWNER',
  isShared: false,
  country: null,
  settings: { inspectionType: 'data_driven' },
};

test('the owner can open the varroa settings tab', async ({ page, mount }) => {
  // By path: a glob would also catch the app's own /src/api/ modules.
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => route.fulfill({ json: [] }),
  );
  await page.route('**/api/apiaries', route =>
    route.fulfill({ json: { apiaries: [apiary], pendingMemberships: 0 } }),
  );
  await page.route('**/api/apiaries/apiary-1', route =>
    route.fulfill({ json: apiary }),
  );
  await mount('pages/apiaries/apiary-detail-page/Page');

  await page.getByRole('tab', { name: 'Varroa' }).click();
  await expect(page.getByLabel('Infestation threshold (%)')).toHaveValue('3');
});

test('ranks the hives by varroa urgency', async ({ page, mount }) => {
  await page.clock.setFixedTime(new Date('2026-08-20T12:00:00Z'));
  const hive = (id: string, name: string) => ({ id, name, status: 'ACTIVE' });
  const record = (hiveId: string, day: string, details: object) => ({
    id: `${hiveId}-${day}`,
    hiveId,
    date: `${day}T10:00:00Z`,
    details,
    ...details,
  });
  const drop = (hiveId: string, day: string, mites: number) =>
    record(hiveId, day, {
      type: 'VARROA_COUNT',
      method: 'NATURAL_DROP',
      mites,
      days: 3,
    });
  const wash = (hiveId: string, day: string, mites: number) =>
    record(hiveId, day, {
      type: 'VARROA_COUNT',
      method: 'ALCOHOL_WASH',
      mites,
      sampleSize: 300,
    });
  const actions: Record<string, unknown[]> = {
    VARROA_COUNT: [
      drop('calm', '2026-06-01', 3),
      drop('calm', '2026-07-05', 5),
      drop('calm', '2026-08-10', 5),
      wash('sick', '2026-06-01', 3),
      wash('sick', '2026-07-05', 6),
      wash('sick', '2026-08-10', 13),
      drop('treated', '2026-07-20', 27),
      drop('treated', '2026-08-12', 126),
      drop('rising', '2026-07-05', 6),
      drop('rising', '2026-08-10', 21),
    ],
    TREATMENT: [
      record('treated', '2026-08-08', {
        type: 'TREATMENT',
        product: 'Formic Pro',
        unit: 'pcs',
      }),
    ],
  };
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const url = new URL(route.request().url());
      const byPath: Record<string, unknown> = {
        '/api/apiaries': { apiaries: [apiary], pendingMemberships: 0 },
        '/api/apiaries/apiary-1': apiary,
        '/api/hives': [
          hive('calm', 'Calm hive'),
          hive('sick', 'Sick hive'),
          hive('new', 'New hive'),
          hive('treated', 'Treated hive'),
          hive('rising', 'Rising hive'),
        ],
        '/api/actions': actions[url.searchParams.get('type') ?? ''] ?? [],
      };
      return route.fulfill({ json: byPath[url.pathname] ?? [] });
    },
  );
  await mount('pages/apiaries/apiary-detail-page/Page');
  await page.getByRole('tab', { name: 'Varroa' }).click();

  const tiles = page.getByTestId('varroa-tile');
  await expect(tiles).toHaveCount(4);
  await expect(tiles.nth(0)).toContainText('Sick hive');
  await expect(tiles.nth(0)).toContainText('Above threshold');
  await expect(tiles.nth(0)).toContainText('Rising');
  await expect(tiles.nth(1)).toContainText('Rising hive');
  await expect(tiles.nth(1)).toContainText('Watch');
  // 42 mites/day, but caused by the treatment four days earlier.
  await expect(tiles.nth(2)).toContainText('Treatment drop');
  await expect(tiles.nth(2)).not.toContainText('Rising');
  await expect(tiles.nth(3)).toContainText('Calm hive');
  await expect(page.getByRole('link', { name: 'New hive' })).toBeVisible();
});
