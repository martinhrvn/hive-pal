import { expect, test } from '@playwright/test';

const STORY = 'components/nav-main/Nav';

test('marks the page the user is on, and moves along with it', async ({
  page,
  mount,
}) => {
  await mount(STORY, { path: '/hives/123' });
  const current = page.locator('[aria-current="page"]');
  await expect(current).toHaveText('All Hives');

  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(current).toHaveText('Settings');
});

test('navigates with real links', async ({ page, mount }) => {
  await mount(STORY);
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
    'href',
    '/',
  );
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/settings',
  );
});
