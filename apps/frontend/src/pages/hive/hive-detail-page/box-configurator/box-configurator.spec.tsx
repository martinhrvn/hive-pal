import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const STORY = 'pages/hive/hive-detail-page/box-configurator/box-configurator';

// Answers every API call and captures the saved boxes.
async function mockApi(page: Page) {
  const saved: Record<string, unknown>[][] = [];
  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      if (route.request().method() === 'PUT') {
        saved.push(route.request().postDataJSON().boxes);
        return route.fulfill({ json: {} });
      }
      return route.fulfill({ json: [] });
    },
  );
  return saved;
}

const group = (page: Page, n: number) =>
  page.getByRole('group', { name: new RegExp(`^Box ${n}:`) });
const edit = (page: Page) =>
  page.getByRole('button', { name: 'Edit Configuration' }).click();
const partitions = (page: Page) =>
  page.getByRole('spinbutton', { name: 'Partitions' });
const maxFrames = (page: Page) =>
  page.getByRole('spinbutton', { name: 'Maximum Frames' });
const save = (page: Page) =>
  page.getByRole('button', { name: 'Save', exact: true }).click();

test('edits partitions separately from frames', async ({ mount, page }) => {
  const saved = await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await expect(group(page, 1)).toContainText('6/12 · 2 partitions');
  await expect(group(page, 2)).toContainText('10/12 · 1 partition');

  // Editing starts on the bottom box.
  await edit(page);
  await expect(partitions(page)).toHaveValue('2');
  await page.getByRole('button', { name: 'Increase: Partitions' }).click();
  await expect(group(page, 1)).toContainText('6/12 · 3 partitions');

  // At zero they are not mentioned, and can't go lower.
  await page.getByRole('button', { name: /^Select Box 2/ }).click();
  await page.getByRole('button', { name: 'Decrease: Partitions' }).click();
  await expect(group(page, 2)).not.toContainText('partition');
  await expect(
    page.getByRole('button', { name: 'Decrease: Partitions' }),
  ).toBeDisabled();

  await save(page);
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toMatchObject([
    { position: 0, frameCount: 6, partitionCount: 3 },
    { position: 1, frameCount: 10, partitionCount: 0 },
  ]);
});

test('feeder boxes have no partitions', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);

  await page.getByRole('combobox', { name: 'Purpose' }).click();
  await page.getByRole('option', { name: 'Feeder Box' }).click();

  await expect(partitions(page)).toHaveCount(0);
  await expect(group(page, 1)).not.toContainText('partition');
});

test('maximum frames can be retyped but not set to zero', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);

  await maxFrames(page).fill('0');
  await maxFrames(page).blur();
  await expect(maxFrames(page)).toHaveValue('12');

  await maxFrames(page).fill('');
  await maxFrames(page).pressSequentially('5');
  // Frames can't exceed the new maximum.
  await expect(page.getByText('Frames: 5 / 5')).toBeVisible();
});

test('a new box fits the hive it is added to', async ({ mount, page }) => {
  const saved = await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);

  await page.getByRole('button', { name: 'Add Box' }).click();
  await page
    .getByRole('group', { name: /^Box 3:/ })
    .getByRole('button', { name: 'Move box down' })
    .click();
  await save(page);

  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toMatchObject([
    { position: 0, type: 'BROOD' },
    { position: 1, type: 'HONEY', variant: 'DADANT', maxFrameCount: 12 },
    { position: 2, color: '#eab308' },
  ]);
  expect(saved[0][1]).not.toHaveProperty('id');
});

test('marks the current colour', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);

  const colors = page.getByRole('group', { name: 'Color' });
  await expect(
    colors.getByRole('button', { pressed: true }),
  ).toHaveAccessibleName('Blue');
  await colors.getByRole('button', { name: 'White' }).click();
  await expect(
    colors.getByRole('button', { pressed: true }),
  ).toHaveAccessibleName('White');
});

test('on a phone, selecting a box brings its settings into view', async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);
  await expect(page.getByLabel('Purpose')).not.toBeInViewport();
  await expect(
    group(page, 2).getByRole('button', { name: 'Remove box' }),
  ).toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: /^Select Box 2/ }).click();

  await expect(page.getByLabel('Purpose')).toBeInViewport();
});

test('the hive form starts with one brood box', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/Builder`);

  await expect(group(page, 1)).toContainText('Brood');
  await page.getByRole('button', { name: /^Select Box 1/ }).click();
  await expect(partitions(page)).toHaveValue('0');
});

test('unsaved boxes do not follow the user to another hive', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(`${STORY}/SwitchHive`);
  await expect(group(page, 2)).toBeVisible();
  await edit(page);
  await page.getByRole('button', { name: 'Add Box' }).click();
  await expect(group(page, 3)).toBeVisible();

  await page.getByRole('button', { name: 'Next hive' }).click();

  await expect(group(page, 1)).toBeVisible();
  await expect(group(page, 2)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Edit Configuration' }),
  ).toBeVisible();
});

test('cancelling brings the saved boxes back', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);
  await group(page, 2).getByRole('button', { name: 'Remove box' }).click();
  await expect(group(page, 2)).toHaveCount(0);

  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(group(page, 2)).toBeVisible();
});

test('a hive without boxes offers to add the first one', async ({
  mount,
  page,
}) => {
  await mockApi(page);
  await mount(`${STORY}/Empty`);

  await page.getByRole('button', { name: 'Add Box' }).click();

  await expect(group(page, 1)).toContainText('Brood');
  await expect(partitions(page)).toHaveValue('0');
});

test('shows and records maintenance', async ({ mount, page }) => {
  const recorded: Record<string, unknown>[] = [];
  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      if (route.request().method() === 'POST') {
        recorded.push(route.request().postDataJSON());
        return route.fulfill({ json: {} });
      }
      const maintenance = (status: string, component: string) => ({
        id: status,
        type: 'MAINTENANCE',
        date: '2026-05-01T10:00:00.000Z',
        details: { type: 'MAINTENANCE', component, status },
      });
      return route.fulfill({
        json: route.request().url().includes('/api/actions')
          ? [maintenance('REPLACED', 'COVER'), maintenance('CLEANED', 'COVER')]
          : [],
      });
    },
  );
  await mount(`${STORY}/Configurator`);

  // Only the latest one, and only on the cover.
  await expect(page.getByRole('button', { name: /^Replaced/ })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Cleaned/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^Replaced/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cleaned' })
    .click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(recorded).toMatchObject([
    { details: { component: 'COVER', status: 'CLEANED' } },
  ]);
});

test('names the box whose settings are shown', async ({ mount, page }) => {
  await mockApi(page);
  await mount(`${STORY}/Configurator`);
  await edit(page);
  const title = page.locator('[data-slot="card-title"]').last();
  await expect(title).toHaveText('Box 1: Brood');

  await page.getByRole('button', { name: /^Select Box 2/ }).click();

  await expect(title).toHaveText('Box 2: Honey');
  await expect(
    page.getByRole('button', { name: /^Select Box/, pressed: true }),
  ).toHaveAccessibleName('Select Box 2: Honey');
});

test('clicking a box opens its settings', async ({ mount, page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await mockApi(page);
  await mount(`${STORY}/Configurator`);

  await page.getByRole('button', { name: 'Edit Box 2: Honey' }).click();

  await expect(partitions(page)).toHaveValue('1');
  await expect(page.getByLabel('Purpose')).toBeInViewport();
});
