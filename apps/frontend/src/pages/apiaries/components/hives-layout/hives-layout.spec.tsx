import { expect, test } from '@playwright/test';

const STORY =
  'pages/apiaries/components/hives-layout/hives-layout/LayoutAndMinimap';
const APIARY_ID = '11111111-1111-4111-8111-111111111111';

const hive = (id: string, name: string, extra: object = {}) => ({
  id,
  name,
  apiaryId: APIARY_ID,
  status: 'ACTIVE',
  boxes: [],
  alerts: [],
  ...extra,
});

// #371: an un-archived hive can come back to a cell that was given away.
test('hives sharing a cell all stay visible', async ({ mount, page }) => {
  const cell = { positionRow: 0, positionCol: 1 };
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const { pathname } = new URL(route.request().url());
      return route.fulfill({
        json: pathname.startsWith('/api/hives')
          ? [
              hive('b', 'TEST B', cell),
              hive('a', 'TEST A', cell),
              hive('c', 'Archived', { ...cell, status: 'ARCHIVED' }),
            ]
          : [],
      });
    },
  );
  await mount(STORY, { apiaryId: APIARY_ID });

  await expect(
    page.locator('[data-testid="layout-cell"][data-row="0"][data-col="1"]'),
  ).toContainText('TEST A');
  const unpositioned = page.locator('[data-testid="unpositioned-hives"]');
  await expect(unpositioned).toContainText('TEST B');
  await expect(unpositioned).not.toContainText('TEST A');

  const minimap = page.getByTestId('minimap');
  await expect(minimap.getByRole('link', { name: 'TEST A' })).toBeVisible();
  await expect(minimap.getByRole('link', { name: 'TEST B' })).toBeVisible();

  await expect(page.getByText('Archived')).toHaveCount(0);
});
