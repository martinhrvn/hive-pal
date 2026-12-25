import { expect, type Page, test } from '@playwright/test';

const STORY = 'pages/harvest/harvest-detail-page/Page';

const harvest = {
  id: 'harvest-1',
  apiaryId: 'apiary-1',
  date: '2026-07-01T10:00:00.000Z',
  status: 'IN_PROGRESS',
  totalWeight: 100,
  totalWeightUnit: 'lb',
  notes: 'Linden flow',
  harvestHives: [
    {
      id: 'hh-1',
      hiveId: 'hive-1',
      hiveName: 'Hive A',
      framesTaken: 4,
      honeyAmount: 100,
      honeyAmountUnit: 'lb',
      honeyPercentage: 100,
    },
  ],
  createdAt: '2026-07-01T10:00:00.000Z',
  updatedAt: '2026-07-01T10:00:00.000Z',
};

const draft = {
  ...harvest,
  status: 'DRAFT',
  totalWeight: undefined,
  harvestHives: [
    { id: 'hh-1', hiveId: 'hive-1', hiveName: 'Hive A', framesTaken: 4 },
  ],
};

type Write = { method: string; path: string; body: unknown };

/** Serves the page's data and collects every write. */
const mockApi = async (
  page: Page,
  {
    data = harvest as object,
    role = 'OWNER',
    units = 'metric',
    hives = [{ id: 'hive-1', name: 'Hive A' }] as object[],
  } = {},
) => {
  const writes: Write[] = [];
  // By path: a glob would also catch the app's own /src/api/ modules.
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() !== 'GET') {
        writes.push({
          method: request.method(),
          path,
          body: request.postDataJSON(),
        });
        return route.fulfill({ json: {} });
      }
      const byPath: Record<string, unknown> = {
        '/api/harvests/harvest-1': data,
        // Preferences are only loaded for a signed-in user
        '/api/auth/get-session': {
          session: { id: 'session-1' },
          user: { id: 'user-1' },
        },
        '/api/users/preferences': { units },
        '/api/hives': hives,
        '/api/apiaries': {
          apiaries: [{ id: 'apiary-1', name: 'Home', role }],
          pendingMemberships: 0,
        },
      };
      return route.fulfill({ json: byPath[path] ?? [] });
    },
  );
  return writes;
};

test('sends a weight as typed, with the unit of the user', async ({
  page,
  mount,
}) => {
  const writes = await mockApi(page, { data: draft, units: 'imperial' });
  await mount(STORY);
  await page.getByRole('button', { name: 'Set Weight' }).click();
  await expect(page.getByText('lb', { exact: true })).toBeVisible();
  await page.getByLabel('Total Weight').fill('100');
  await page.getByLabel('Total Weight').press('Enter');

  await expect(page.getByLabel('Total Weight')).toBeHidden();
  expect(writes.map(write => write.body)).toEqual([
    { totalWeight: 100, totalWeightUnit: 'lb' },
  ]);
});

test('keeps the unit of a weight that is already set', async ({
  page,
  mount,
}) => {
  const writes = await mockApi(page, { units: 'metric' });
  await mount(STORY);
  await page.getByRole('button', { name: 'Edit weight' }).click();
  await expect(page.getByLabel('Total Weight')).toHaveValue('100');
  await page.getByLabel('Total Weight').fill('110');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByLabel('Total Weight')).toBeHidden();
  expect(writes.map(write => write.body)).toEqual([
    { totalWeight: 110, totalWeightUnit: 'lb' },
  ]);
});

for (const [name, weight] of [
  ['zero', '0'],
  ['empty', ''],
]) {
  test(`rejects a weight that is ${name}`, async ({ page, mount }) => {
    const writes = await mockApi(page, { data: draft });
    await mount(STORY);
    await page.getByRole('button', { name: 'Set Weight' }).click();
    await page.getByLabel('Total Weight').fill(weight);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('Please enter a valid weight')).toBeVisible();
    expect(writes).toEqual([]);
  });
}

test('recalculates changed hives without losing the unit', async ({
  page,
  mount,
}) => {
  const writes = await mockApi(page);
  await mount(STORY);
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  const frames = page.getByRole('spinbutton', { name: 'Frames from Hive A' });
  // Can be cleared while typing
  await frames.fill('');
  await expect(frames).toHaveValue('');
  await frames.pressSequentially('7');
  await page.getByRole('button', { name: 'Save & Recalculate' }).click();

  await expect(frames).toBeHidden();
  expect(writes.map(write => write.body)).toEqual([
    {
      harvestHives: [{ hiveId: 'hive-1', framesTaken: 7 }],
      totalWeight: 100,
      totalWeightUnit: 'lb',
    },
  ]);
});

test('still lists a harvested hive that left the hive list', async ({
  page,
  mount,
}) => {
  await mockApi(page, { hives: [{ id: 'hive-2', name: 'Hive B' }] });
  await mount(STORY);
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  await expect(page.getByRole('checkbox', { name: 'Hive B' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Hive A' })).toBeChecked();
});

test('a viewer sees the harvest without any way to change it', async ({
  page,
  mount,
}) => {
  await mockApi(page, { role: 'VIEWER' });
  await mount(STORY);
  await expect(page.getByText('Linden flow')).toBeVisible();
  await expect(page.getByText('100 lb')).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
});

test('a completed harvest only allows reopen, delete and traceability', async ({
  page,
  mount,
}) => {
  await mockApi(page, { data: { ...harvest, status: 'COMPLETED' } });
  await mount(STORY);
  await expect(page.getByRole('button', { name: 'Reopen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit/ })).toHaveCount(1);
});

test('finalizes only once while the request is running', async ({
  page,
  mount,
}) => {
  await mockApi(page);
  let release = () => {};
  const held = new Promise<void>(resolve => (release = resolve));
  await page.route('**/api/harvests/harvest-1/finalize', async route => {
    await held;
    await route.fulfill({ json: {} });
  });
  await mount(STORY);
  const finalize = page.getByRole('button', { name: 'Finalize' });
  await finalize.click();
  await expect(finalize).toBeDisabled();
  release();
  await expect(page.getByText('Harvest finalized successfully')).toBeVisible();
});

test('deleting returns to the list without loading the harvest again', async ({
  page,
  mount,
}) => {
  const writes = await mockApi(page);
  let deleted = false;
  let loadsAfterDelete = 0;
  page.on('request', request => {
    if (!request.url().endsWith('/api/harvests/harvest-1')) return;
    if (request.method() === 'DELETE') deleted = true;
    else if (deleted) loadsAfterDelete++;
  });
  await mount(STORY);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Delete Harvest?' })
    .getByRole('button', { name: 'Delete' })
    .click();

  await expect(
    page.getByRole('heading', { name: 'Harvest list' }),
  ).toBeVisible();
  expect(writes.map(write => write.method)).toEqual(['DELETE']);
  expect(loadsAfterDelete).toBe(0);
});

test('offers a retry when loading fails', async ({ page, mount }) => {
  await mockApi(page);
  let fail = true;
  await page.route('**/api/harvests/harvest-1', route =>
    fail ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
  );
  await mount(STORY);
  await expect(
    page.getByText('The harvest could not be loaded.'),
  ).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect(page.getByText('Linden flow')).toBeVisible();
});

test('says so when the harvest does not exist', async ({ page, mount }) => {
  await mockApi(page);
  await page.route('**/api/harvests/harvest-1', route =>
    route.fulfill({ status: 404, json: {} }),
  );
  await mount(STORY);
  await expect(page.getByText('Harvest not found')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try Again' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to harvests' }).click();
  await expect(
    page.getByRole('heading', { name: 'Harvest list' }),
  ).toBeVisible();
});
