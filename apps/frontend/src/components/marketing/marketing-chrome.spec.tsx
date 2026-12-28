import { expect, test } from '@playwright/test';

const STORY = 'components/marketing/marketing-chrome/Header';

for (const language of ['en', 'sk', 'fr', 'ru']) {
  test(`offers sign-in and sign-up on a small phone (${language})`, async ({
    page,
    mount,
  }) => {
    await page.addInitScript(
      code => localStorage.setItem('language', code),
      language,
    );
    await page.setViewportSize({ width: 320, height: 568 });
    await mount(STORY);

    const header = page.getByRole('banner');
    await expect(header.locator('a[href="/login"]')).toBeInViewport({
      ratio: 1,
    });
    await expect(header.locator('a[href="/register"]')).toBeInViewport({
      ratio: 1,
    });
  });
}
