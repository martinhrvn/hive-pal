import { expect, test, type Page } from '@playwright/test';

const STORY = 'components/common/hive-select/HiveSelectWithValue';

const apiaries = [
  { id: 'home', name: 'Home', role: 'OWNER', settings: {} },
  { id: 'forest', name: 'Forest', role: 'EDITOR', settings: {} },
  { id: 'club', name: 'Club', role: 'VIEWER', settings: {} },
  { id: 'garden', name: 'Garden', role: 'EDITOR', settings: {} },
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
  hive('Garden 1', 'garden'),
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

  const field = page.getByRole('combobox');
  await expect(field).toHaveText('No hive');
  await field.click();
  await expect(page.getByRole('option')).toHaveText([
    'No hive',
    'Home 2',
    'Home 3',
    'Home 10',
    'Forest 1',
    'Garden 1',
  ]);
  await expect(page.getByRole('group', { name: 'Forest' })).toBeVisible();

  await page.getByRole('option', { name: 'Forest 1' }).click();
  await expect(page.getByTestId('value')).toHaveText('Forest 1');
  await expect(page.getByRole('option')).toHaveCount(0);
  // The field also says which apiary the hive is in
  await expect(page.getByRole('combobox')).toHaveText('Forest 1Forest');
});

test('finds a hive by typing, with the keyboard alone', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable', noneLabel: 'No hive' });

  await page.getByRole('combobox').focus();
  await page.keyboard.press('Enter');
  const search = page.getByPlaceholder('Search hives or apiaries');
  await expect(search).toBeFocused();

  await search.fill('nothing like it');
  await expect(page.getByText('No results')).toBeVisible();

  // An apiary's name finds all of its hives
  await search.fill('HOME');
  await expect(page.getByRole('option')).toHaveText([
    'Home 2',
    'Home 3',
    'Home 10',
  ]);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('value')).toHaveText('Home 3');
  await expect(page.getByRole('combobox')).toBeFocused();
});

test('shows an apiary map in place of the options', async ({ mount, page }) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable', excludeHiveId: 'Home 2' });
  await page.getByRole('combobox').click();
  await page.getByRole('button', { name: 'Show the map of Home' }).click();
  await expect(page.getByRole('option')).toHaveCount(0);

  // Hives that can't be picked still show where they stand
  await expect(page.getByRole('button', { name: 'Home 2' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Home dead' })).toBeDisabled();
  // Not on the layout, but still offered
  await expect(page.getByRole('button', { name: 'Home 3' })).toBeEnabled();

  await page.getByRole('button', { name: 'Home 10' }).click();
  await expect(page.getByTestId('value')).toHaveText('Home 10');
  await expect(page.getByRole('button', { name: 'Home 3' })).toHaveCount(0);
});

test('opens the map with the keyboard and goes back to the list', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable' });
  await page.getByRole('combobox').click();

  await page.getByRole('button', { name: 'Show the map of Forest' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Forest 1' })).toBeVisible();
  await expect(page.getByTestId('value')).toHaveText('none');

  const back = page.getByRole('button', { name: 'Back to the list' });
  await expect(back).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option')).toHaveCount(5);
});

test('offers no map for an apiary without a layout', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(STORY, { scope: 'editable' });
  await page.getByRole('combobox').click();
  await expect(page.getByRole('group', { name: 'Garden' })).toBeVisible();
  const maps = page.getByRole('button', { name: /^Show the map of/ });
  await expect(maps).toHaveCount(2);
  await expect(maps.and(page.getByTitle(/Garden/))).toHaveCount(0);
});
