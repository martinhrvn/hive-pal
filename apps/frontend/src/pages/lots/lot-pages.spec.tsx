import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

const STORY = 'pages/lots/lot-pages/Pages';
const LIST = '/harvests/lots';
const DETAIL = '/harvests/lots/lot-1';

const harvest = {
  id: 'harvest-1',
  apiaryId: 'apiary-1',
  apiaryName: 'Meadow',
  date: '2026-07-01T10:00:00.000Z',
  weight: 12.5,
  weightUnit: 'kg',
  moisture: 17.8,
  honeyType: 'Linden',
  hiveCount: 2,
};

const lot = {
  id: 'lot-1',
  number: 'L2026-001',
  honeyType: 'Linden',
  bestBefore: '2028-06-30',
  bottledAt: null,
  totalWeight: 12.5,
  totalWeightUnit: 'kg',
  isPublic: false,
  isOwner: true,
  harvestCount: 1,
  notes: 'Private note',
  publicToken: null as string | null,
  canEdit: true,
  harvests: [harvest],
};

const free = { ...harvest, id: 'harvest-2', apiaryName: 'Forest edge' };

const publicLot = {
  number: 'L2026-001',
  honeyType: 'Linden',
  bestBefore: '2028-06-30',
  bottledAt: null,
  producerName: 'Meadow Honey',
  harvests: [
    {
      date: harvest.date,
      apiaryName: 'Meadow',
      moisture: 17.8,
      honeyType: 'Linden',
    },
  ],
};

type Write = { method: string; path: string; body: unknown };

/** Serves the pages' data and collects every write. */
const mockApi = async (
  page: Page,
  { data = {}, writeStatus = 200, publicStatus = 200 } = {},
) => {
  const writes: Write[] = [];
  const current = { ...lot, ...data };
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() !== 'GET') {
        const body = request.postDataJSON();
        writes.push({ method: request.method(), path, body });
        if (writeStatus !== 200) {
          return route.fulfill({ status: writeStatus, json: {} });
        }
        if (path.endsWith('/public')) {
          Object.assign(current, body, { publicToken: 'token-1' });
        }
        return route.fulfill({
          json: path.includes('settings') ? body : current,
        });
      }
      if (path === '/api/public/lots/token-1') {
        return route.fulfill({ status: publicStatus, json: publicLot });
      }
      const byPath: Record<string, unknown> = {
        '/api/lots': [current, { ...lot, id: 'lot-2', number: 'BLEND' }],
        '/api/lots/settings': {
          numberPattern: 'L{{year}}-{{seq}}',
          producerName: null,
        },
        '/api/lots/lot-1': current,
        '/api/lots/lot-1/available-harvests': [free],
        '/api/auth/get-session': {
          session: { id: 'session-1' },
          user: { id: 'user-1' },
        },
        '/api/apiaries': {
          apiaries: [{ id: 'apiary-1', name: 'Meadow', role: 'OWNER' }],
          pendingMemberships: 0,
        },
        '/api/users/preferences': {},
      };
      return route.fulfill({ json: byPath[path] ?? [] });
    },
  );
  return writes;
};

test.describe('list', () => {
  test('searches lots', async ({ page, mount }) => {
    await mockApi(page);
    await mount(STORY, { path: LIST });
    await expect(page.getByRole('link', { name: 'L2026-001' })).toBeVisible();
    await page.getByRole('searchbox').fill('blend');
    await expect(page.getByRole('link', { name: 'L2026-001' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'BLEND' })).toBeVisible();
  });

  test('creates a lot without a number and opens it', async ({
    page,
    mount,
  }) => {
    const writes = await mockApi(page);
    await mount(STORY, { path: LIST });
    await page.getByRole('button', { name: 'New lot' }).click();
    await page.getByLabel('Bottled on').fill('2026-08-01');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(
      page.getByRole('heading', { name: 'Lot L2026-001' }),
    ).toBeVisible();
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/api/lots',
        body: {
          number: null,
          honeyType: null,
          bottledAt: '2026-08-01',
          bestBefore: null,
          notes: null,
          timeZone: expect.any(String),
        },
      },
    ]);
  });

  test('says when the number is taken', async ({ page, mount }) => {
    await mockApi(page, { writeStatus: 409 });
    await mount(STORY, { path: LIST });
    await page.getByRole('button', { name: 'New lot' }).click();
    await page.getByLabel('Lot number').fill('BLEND');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(
      page.getByText('You already have a lot with this number'),
    ).toBeVisible();
  });

  test('previews the number pattern and blocks an invalid one', async ({
    page,
    mount,
  }) => {
    const writes = await mockApi(page);
    await mount(STORY, { path: LIST });
    await page.getByRole('button', { name: 'Lot settings' }).click();
    const pattern = page.getByLabel('Lot number pattern');
    await expect(page.getByText(/Use {{seq}} for/)).toBeVisible();

    await pattern.fill('MED-');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(/The pattern needs {{seq}}/)).toBeVisible();
    expect(writes).toEqual([]);

    await pattern.fill('MED-{{seq}}');
    await expect(page.getByText('Example: MED-001')).toBeVisible();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(writes[0].body).toEqual({
      numberPattern: 'MED-{{seq}}',
      producerName: null,
    });
  });
});

test.describe('detail', () => {
  test('adds and removes harvests', async ({ page, mount }) => {
    const writes = await mockApi(page);
    await mount(STORY, { path: DETAIL });
    await page.getByRole('combobox', { name: 'Pick a harvest' }).click();
    await page.getByRole('option', { name: /Forest edge/ }).click();
    await page.getByRole('button', { name: 'Add' }).click();
    await page
      .getByRole('button', { name: 'Remove the harvest from 07/01/2026' })
      .click();

    await expect
      .poll(() => writes)
      .toEqual([
        {
          method: 'POST',
          path: '/api/lots/lot-1/harvests',
          body: { harvestId: 'harvest-2' },
        },
        {
          method: 'DELETE',
          path: '/api/lots/lot-1/harvests/harvest-1',
          body: null,
        },
      ]);
  });

  test('shows and downloads the QR code once public', async ({
    page,
    mount,
  }) => {
    await mockApi(page);
    await mount(STORY, { path: DETAIL });
    await expect(page.getByRole('img', { name: /QR code/ })).toBeHidden();
    await page.getByRole('switch').click();

    await expect(
      page.getByRole('img', { name: 'QR code for lot L2026-001' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /\/lot\/token-1$/ }),
    ).toBeVisible();

    for (const [format, start] of [
      ['SVG', '<svg'],
      ['PNG', '\x89PNG'],
    ]) {
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: `Download ${format}` }).click();
      const file = await download;
      expect(file.suggestedFilename()).toBe(
        `L2026-001.${format.toLowerCase()}`,
      );
      const content = await readFile(await file.path(), 'latin1');
      expect(content.startsWith(start)).toBe(true);
    }
  });

  test('warns about printed codes', async ({ page, mount }) => {
    await mockApi(page, { data: { publicToken: 'token-1' } });
    await mount(STORY, { path: DETAIL });
    await expect(page.getByText(/already printed do not work/)).toBeVisible();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(
      page.getByText(/already printed for this lot will stop working/),
    ).toBeVisible();
  });

  test('is read-only for viewers', async ({ page, mount }) => {
    await mockApi(page, { data: { canEdit: false, isOwner: false } });
    await mount(STORY, { path: DETAIL });
    await expect(page.getByText('Private note')).toBeVisible();
    for (const name of ['Edit', 'Add', 'Delete']) {
      await expect(page.getByRole('button', { name })).toBeHidden();
    }
    await expect(page.getByText('Public page')).toBeHidden();
  });
});

test.describe('public page', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });

  test('shows the lot and its harvests', async ({ page, mount }) => {
    await mockApi(page);
    await mount(STORY, { path: '/lot/token-1' });
    await expect(
      page.getByRole('heading', { name: 'Honey lot L2026-001' }),
    ).toBeVisible();
    await expect(page.getByText('Meadow Honey')).toBeVisible();
    // The day that was entered, also west of UTC
    await expect(page.getByText('June 30, 2028')).toBeVisible();
    await expect(page.getByText('17.8 %')).toBeVisible();
    // Empty fields are left out
    await expect(page.getByText('Bottled on')).toBeHidden();
  });

  test('tells a missing lot from a failed load', async ({ page, mount }) => {
    await mockApi(page, { publicStatus: 404 });
    await mount(STORY, { path: '/lot/token-1' });
    await expect(page.getByText('This lot is not available')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeHidden();
  });

  test('offers a retry when loading fails', async ({ page, mount }) => {
    await mockApi(page, { publicStatus: 500 });
    await mount(STORY, { path: '/lot/token-1' });
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
  });
});
