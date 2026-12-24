import { expect, test } from '../fixtures';

// Logged out: these pages have no dashboard around them.
test.describe('Public pages', { tag: ['@extended'] }, () => {
  for (const path of ['/privacy-policy', '/lot/unknown', '/shared/unknown'])
    test(`${path} is centred in the window`, async ({ page }) => {
      await page.goto(path);
      const heading = page.getByRole('heading', { level: 1 });
      await expect(heading).toBeVisible();

      // Halfway between the page content's left and right margins.
      const offCentre = await heading.evaluate(h1 => {
        const box = h1.parentElement!.getBoundingClientRect();
        return Math.abs(
          (box.left + box.right) / 2 - document.body.clientWidth / 2,
        );
      });
      expect(offCentre).toBeLessThan(10);
    });
});
