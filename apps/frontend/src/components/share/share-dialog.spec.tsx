import { expect, test } from '@playwright/test';

const STORY = 'components/share/share-dialog/Open';

test('loads the preview image once', async ({ page, mount, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const images = new Set<string>();
  await page.route('**/api/shares/abc/image**', route => {
    images.add(route.request().url());
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg/>' });
  });
  await mount(STORY);
  await expect(page.getByRole('textbox', { name: 'Share link' })).toHaveValue(
    'https://example.test/s/abc',
  );
  // Copying re-renders the dialog
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.locator('svg.lucide-check')).toBeVisible();
  expect(images.size).toBe(1);
});

test('does not save an error response as the image', async ({
  page,
  mount,
}) => {
  await page.route('**/api/shares/abc/image**', route =>
    route.fulfill({ status: 500, json: {} }),
  );
  await mount(STORY);
  await page.getByRole('button', { name: 'Image' }).click();
  await expect(page.getByText('Failed to download image')).toBeVisible();
});
