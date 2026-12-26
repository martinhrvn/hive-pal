import { expect, type Page, test } from '@playwright/test';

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

test.describe('states and permissions', () => {
  const PAGE = 'pages/apiaries/apiary-detail-page/Page';

  /** Mocks the API; `byPath` wins over the defaults. */
  const mockApi = (
    page: Page,
    byPath: Record<string, unknown> = {},
    role = 'OWNER',
  ) =>
    page.route(
      url => url.pathname.startsWith('/api/'),
      route => {
        const { pathname } = new URL(route.request().url());
        const own = { ...apiary, role };
        const json = {
          '/api/apiaries': { apiaries: [own], pendingMemberships: 0 },
          '/api/apiaries/apiary-1': own,
          ...byPath,
        }[pathname];
        return typeof json === 'number'
          ? route.fulfill({ status: json, json: {} })
          : route.fulfill({ json: json ?? [] });
      },
    );

  test('only the owner can delete the apiary', async ({ page, mount }) => {
    await mockApi(page, {}, 'EDITOR');
    await mount(PAGE);
    await expect(page.getByRole('link', { name: 'Edit Apiary' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Delete Apiary' }),
    ).toHaveCount(0);

    await page.unrouteAll();
    await mockApi(page);
    await page.reload();
    await mount(PAGE);
    await expect(
      page.getByRole('button', { name: 'Delete Apiary' }),
    ).toBeVisible();
  });

  test('tells a missing apiary from one that failed to load', async ({
    page,
    mount,
  }) => {
    await mockApi(page, { '/api/apiaries/apiary-1': 404 });
    await mount(PAGE);
    await expect(page.getByText('Apiary not found')).toBeVisible();

    await page.unrouteAll();
    await mockApi(page, { '/api/apiaries/apiary-1': 500 });
    await page.reload();
    await mount(PAGE);
    await expect(page.getByText('Could not load this apiary')).toBeVisible();

    await page.unrouteAll();
    await mockApi(page);
    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Home' }),
    ).toBeVisible();
  });

  test('asks before revoking a link or removing a member', async ({
    page,
    mount,
  }) => {
    await mockApi(page, {
      '/api/apiaries/apiary-1/invites': [
        {
          id: 'invite-1',
          token: 'token',
          role: 'VIEWER',
          createdAt: '2026-08-01T10:00:00Z',
        },
      ],
      '/api/apiaries/apiary-1/members': [
        {
          id: 'member-1',
          userName: 'Eva',
          userEmail: 'eva@example.com',
          role: 'EDITOR',
          status: 'ACTIVE',
        },
      ],
    });
    const deleted: string[] = [];
    page.on('request', request => {
      if (request.method() === 'DELETE')
        deleted.push(new URL(request.url()).pathname);
    });
    await mount(PAGE);
    await page.getByRole('tab', { name: 'Sharing' }).click();

    await page.getByRole('button', { name: 'Revoke link' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Revoke this invite link?');
    expect(deleted).toEqual([]);
    await dialog.getByRole('button', { name: 'Revoke link' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Remove Eva' }).click();
    await expect(dialog).toContainText('Eva will lose access');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();

    expect(deleted).toEqual(['/api/apiaries/apiary-1/invites/invite-1']);
  });
});
