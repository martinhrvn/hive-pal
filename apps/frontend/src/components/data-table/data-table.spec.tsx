import { test, expect, type Page } from '@playwright/test';

const story = (name: string) => `components/data-table/data-table/${name}`;

/** First-column text of the body rows, in display order. */
const names = (page: Page) =>
  page.locator('tbody tr td:first-child').allTextContents();

test('cycles a column through ascending, descending and unsorted', async ({
  mount,
  page,
}) => {
  await mount(story('AllFeatures'), { tableId: 'spec-sort' });
  const header = page.getByRole('columnheader', { name: 'Name' });

  await expect(header).toHaveAttribute('aria-sort', 'none');
  expect(await names(page)).toEqual(['Linden', 'Acacia']);

  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  expect(await names(page)).toEqual(['Acacia', 'Birch']);

  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  expect(await names(page)).toEqual(['Orchard', 'Meadow']);

  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'none');
  expect(await names(page)).toEqual(['Linden', 'Acacia']);
});

test('sorts numbers descending first and keeps empty values last', async ({
  mount,
  page,
}) => {
  await mount(story('AllFeatures'), { tableId: 'spec-numbers' });
  await page
    .getByRole('columnheader', { name: 'Frames' })
    .getByRole('button')
    .click();
  expect(await names(page)).toEqual(['Acacia', 'Orchard']);

  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  expect(await names(page)).toEqual(['Meadow']);
});

test('filters rows by the search box and offers to clear it', async ({
  mount,
  page,
}) => {
  await mount(story('AllFeatures'), { tableId: 'spec-filter' });
  const search = page.getByRole('searchbox', { name: 'Search' });

  await search.fill('calm');
  expect(await names(page)).toEqual(['Linden', 'Orchard']);
  await expect(
    page.getByRole('navigation', { name: 'Pagination' }),
  ).toHaveCount(0);

  await search.fill('nothing like this');
  await expect(page.getByText('No results')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Name' })).toBeVisible();

  await page.getByRole('button', { name: 'Clear search' }).click();
  expect(await names(page)).toEqual(['Linden', 'Acacia']);
});

test('pages through rows and returns to the first page on a new sort', async ({
  mount,
  page,
}) => {
  await mount(story('AllFeatures'), { tableId: 'spec-pages' });
  await expect(page.getByText('Page 1 of 3')).toBeVisible();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 3')).toBeVisible();
  expect(await names(page)).toEqual(['Meadow', 'Orchard']);

  await page
    .getByRole('columnheader', { name: 'Name' })
    .getByRole('button')
    .click();
  await expect(page.getByText('Page 1 of 3')).toBeVisible();
});

test('hides a column and remembers it when mounted again', async ({
  mount,
  page,
}) => {
  await mount(story('AllFeatures'), { tableId: 'spec-columns' });
  await page.getByRole('button', { name: 'Columns' }).click();
  await expect(
    page.getByRole('menuitemcheckbox', { name: 'Name' }),
  ).toHaveCount(0);
  await page.getByRole('menuitemcheckbox', { name: 'Notes' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('columnheader', { name: 'Notes' })).toHaveCount(
    0,
  );

  // Mounting again reads the choice back from localStorage.
  await mount(story('AllFeatures'), { tableId: 'spec-columns' });
  await expect(page.getByRole('columnheader', { name: 'Name' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Notes' })).toHaveCount(
    0,
  );
});

test('shows the empty state instead of the table when there is no data', async ({
  mount,
  page,
}) => {
  await mount(story('Empty'));
  await expect(page.getByText('No hives yet')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('shows placeholder rows under the header while loading', async ({
  mount,
  page,
}) => {
  await mount(story('Loading'));
  await expect(page.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('columnheader', { name: 'Name' })).toBeVisible();
  await expect(page.getByText('No hives yet')).toHaveCount(0);
});

test('reports sort changes and leaves row order to the caller in manual mode', async ({
  mount,
  page,
}) => {
  await mount(story('ControlledSorting'));
  const header = page.getByRole('columnheader', { name: 'Name' });

  await header.getByRole('button').click();
  await expect(page.getByTestId('sorting')).toHaveText(
    '[{"id":"name","desc":false}]',
  );
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  expect(await names(page)).toEqual([
    'Linden',
    'Acacia',
    'Meadow',
    'Orchard',
    'Birch',
  ]);
});
