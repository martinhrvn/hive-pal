import { expect, test } from '@playwright/test';

const apiary = {
  id: 'apiary-1',
  name: 'Home',
  role: 'OWNER',
  isShared: false,
  country: null,
  settings: { inspectionType: 'data_driven' },
};

test('the owner can open the varroa settings tab', async ({ page, mount }) => {
  // By path: a glob would also catch the app's own /src/api/ modules.
  await page.route(
    url => url.pathname.startsWith('/api/'),
    route => route.fulfill({ json: [] }),
  );
  await page.route('**/api/apiaries', route =>
    route.fulfill({ json: { apiaries: [apiary], pendingMemberships: 0 } }),
  );
  await page.route('**/api/apiaries/apiary-1', route =>
    route.fulfill({ json: apiary }),
  );
  await mount('pages/apiaries/apiary-detail-page/Page');

  await page.getByRole('tab', { name: 'Varroa' }).click();
  await expect(page.getByLabel('Infestation threshold (%)')).toHaveValue('3');
});
