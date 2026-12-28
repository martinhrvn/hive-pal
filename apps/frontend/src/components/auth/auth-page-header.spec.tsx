import { expect, test } from '@playwright/test';

const STORY = 'components/auth/auth-page-header/Default';

for (const name of ['Back to Home', 'Hive Pal']) {
  test(`"${name}" leads to the main page`, async ({ page, mount }) => {
    await mount(STORY);
    await page.getByRole('link', { name }).click();
    await expect(page.getByText('Main page')).toBeVisible();
  });
}
