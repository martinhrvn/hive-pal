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

const apiaries = {
  apiaries: [{ id: APIARY_ID, name: 'Home', role: 'OWNER', settings: {} }],
  pendingMemberships: 0,
};
const layoutCell = (row: number, col: number) =>
  `[data-testid="layout-cell"][data-row="${row}"][data-col="${col}"]`;

test('says the hives could not be loaded, and tries again', async ({
  mount,
  page,
}) => {
  let online = false;
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/api/apiaries')
        return route.fulfill({ json: apiaries });
      if (pathname !== '/api/hives') return route.fulfill({ json: [] });
      return online
        ? route.fulfill({
            json: [hive('a', 'TEST A', { positionRow: 0, positionCol: 0 })],
          })
        : route.fulfill({ status: 500, json: {} });
    },
  );
  await mount(STORY, { apiaryId: APIARY_ID });

  // The layout and the minimap.
  await expect(page.getByRole('alert')).toHaveCount(2);
  await expect(page.getByText('No hives in this apiary yet.')).toHaveCount(0);

  online = true;
  await page.getByRole('button', { name: 'Try Again' }).first().click();
  await expect(page.locator(layoutCell(0, 0))).toContainText('TEST A');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const saves of [true, false]) {
  test(`a moved hive shows in its new cell at once and ${saves ? 'stays there' : 'goes back when it cannot be saved'}`, async ({
    mount,
    page,
  }) => {
    let stored = { positionRow: 0, positionCol: 0 };
    let answer = () => {};
    const answered = new Promise<void>(resolve => {
      answer = resolve;
    });
    let sent: unknown;
    await page.route(
      url => url.pathname.startsWith('/api/'),
      async route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'PATCH') {
          sent = request.postDataJSON();
          await answered;
          if (!saves) return route.fulfill({ status: 500, json: {} });
          stored = { positionRow: 0, positionCol: 1 };
          return route.fulfill({ json: {} });
        }
        if (pathname === '/api/apiaries')
          return route.fulfill({ json: apiaries });
        return route.fulfill({
          json: pathname === '/api/hives' ? [hive('a', 'TEST A', stored)] : [],
        });
      },
    );
    await mount(STORY, { apiaryId: APIARY_ID });

    const from = page.locator(layoutCell(0, 0));
    const to = page.locator(layoutCell(0, 1));
    await expect(from).toHaveAttribute('draggable', 'true');
    await from.dragTo(to);

    // The server has not answered yet.
    await expect(to).toContainText('TEST A');
    await expect(from).not.toContainText('TEST A');
    expect(sent).toEqual({ id: 'a', positionRow: 0, positionCol: 1 });

    const refreshed = page.waitForResponse(
      response => new URL(response.url()).pathname === '/api/hives',
    );
    answer();
    await refreshed;
    await expect(saves ? to : from).toContainText('TEST A');
    await expect(saves ? from : to).not.toContainText('TEST A');
  });
}
