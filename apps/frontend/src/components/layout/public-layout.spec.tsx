import { expect, test } from '@playwright/test';

const STORY = 'components/layout/public-layout/Layout';

for (const language of ['en', 'sk']) {
  for (const width of [360, 768, 1024, 1280]) {
    test(`keeps the header on one line (${language}, ${width}px)`, async ({
      page,
      mount,
    }) => {
      await page.addInitScript(
        code => localStorage.setItem('language', code),
        language,
      );
      await page.setViewportSize({ width, height: 700 });
      await mount(STORY);

      const header = page.getByRole('banner');
      await expect(header.locator('a[href="/register"]')).toBeInViewport({
        ratio: 1,
      });
      // Neighbours must not overlap, and no label may wrap to a second line.
      const boxes = await header
        .locator('a:visible, button:visible')
        .evaluateAll(items =>
          items.map(item => {
            const { left, right, height } = item.getBoundingClientRect();
            return { left, right, height };
          }),
        );
      for (const [index, box] of boxes.entries()) {
        expect(box.height).toBeLessThanOrEqual(48);
        if (index > 0) {
          expect(box.left).toBeGreaterThanOrEqual(boxes[index - 1].right);
        }
      }
    });
  }
}
