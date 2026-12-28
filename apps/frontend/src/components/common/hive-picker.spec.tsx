import { expect, test, type Page } from '@playwright/test';

const STORY = 'components/common/hive-picker/HivePickerWithValue';

const apiaries = [
  { id: 'home', name: 'Home', role: 'OWNER', settings: {} },
  { id: 'forest', name: 'Forest', role: 'EDITOR', settings: {} },
  { id: 'club', name: 'Club', role: 'VIEWER', settings: {} },
];
const hive = (id: string, apiaryId: string, extra: object = {}) => ({
  id,
  name: id,
  apiaryId,
  status: 'ACTIVE',
  boxes: [],
  alerts: [],
  ...extra,
});
const hives = [
  hive('Home 10', 'home', { positionRow: 0, positionCol: 0 }),
  hive('Home 2', 'home', { positionRow: 0, positionCol: 1 }),
  hive('Home 3', 'home'),
  hive('Home dead', 'home', {
    positionRow: 1,
    positionCol: 0,
    status: 'DEAD',
  }),
  hive('Forest 1', 'forest', { positionRow: 2, positionCol: 2 }),
  hive('Club 1', 'club'),
];

/** Answers like the API: by apiary, with dead hives only when asked for. */
async function mockApi(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem('hive_pal_apiary_selection', 'home'),
  );
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => {
      const { pathname, searchParams } = new URL(route.request().url());
      if (pathname === '/api/apiaries') {
        return route.fulfill({ json: { apiaries, pendingMemberships: 0 } });
      }
      const apiaryId = searchParams.get('apiaryId');
      return route.fulfill({
        json: hives.filter(
          h =>
            (!apiaryId || h.apiaryId === apiaryId) &&
            (h.status !== 'DEAD' || searchParams.has('includeInactive')),
        ),
      });
    },
  );
}

test('lists the selected apiary first, then the other editable ones', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable', noneLabel: 'No hive' });

  await page.getByRole('combobox').click();
  await expect(page.getByRole('option')).toHaveText([
    'No hive',
    'Home 2',
    'Home 3',
    'Home 10',
    'Forest 1',
  ]);
  await expect(page.getByRole('group', { name: 'Forest' })).toBeVisible();

  await page.getByRole('option', { name: 'Forest 1' }).click();
  await expect(page.getByTestId('value')).toHaveText('Forest 1');
});

test('picks a hive on the map, with the keyboard too', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable', excludeHiveId: 'Home 2' });
  await page.getByRole('tab', { name: 'Map' }).click();

  // Hives that can't be picked still show where they stand
  await expect(page.getByRole('button', { name: 'Home 2' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Home dead' })).toBeDisabled();

  const placed = page.getByRole('button', { name: 'Home 10' });
  await placed.click();
  await expect(placed).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('value')).toHaveText('Home 10');

  // Not on the layout, but still offered
  await page.getByRole('button', { name: 'Home 3' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('value')).toHaveText('Home 3');
});

test('shows another apiary on the map and keeps the choice in the list', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable' });
  await page.getByRole('tab', { name: 'Map' }).click();

  await page.getByRole('combobox', { name: 'Apiary' }).click();
  await expect(page.getByRole('option')).toHaveText(['Home', 'Forest']);
  await page.getByRole('option', { name: 'Forest' }).click();
  await page.getByRole('button', { name: 'Forest 1' }).click();
  await expect(page.getByText('Selected: Forest 1 (Forest)')).toBeVisible();

  await page.getByRole('tab', { name: 'List' }).click();
  await expect(page.getByRole('combobox')).toHaveText('Forest 1');
});
