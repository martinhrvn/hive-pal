import { expect, test } from '@playwright/test';

const STORY = 'components/apiary-switcher/Switcher';
const APIARIES = {
  apiaries: [{ id: 'apiary-1', name: 'Orchard', location: 'Hill' }],
  pendingMemberships: 0,
};

test('shows a placeholder, not "no apiary", until the apiaries arrive', async ({
  page,
  mount,
}) => {
  let respond = () => {};
  const held = new Promise<void>(resolve => (respond = resolve));
  await page.route('**/api/apiaries', async route => {
    await held;
    await route.fulfill({ json: APIARIES });
  });
  await mount(STORY);

  await expect(page.locator('[aria-busy="true"]')).toBeVisible();
  await expect(page.getByText('No apiary selected')).toHaveCount(0);

  respond();
  await expect(page.getByRole('button', { name: /Orchard/ })).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
});

test('offers a retry when the apiaries could not be loaded', async ({
  page,
  mount,
}) => {
  let fail = true;
  await page.route('**/api/apiaries', route =>
    fail ? route.fulfill({ status: 500 }) : route.fulfill({ json: APIARIES }),
  );
  await mount(STORY);

  const retry = page.getByRole('button', { name: /Could not load apiaries/ });
  await expect(retry).toBeVisible();
  fail = false;
  await retry.click();
  await expect(page.getByRole('button', { name: /Orchard/ })).toBeVisible();
});

test('says so when the user really has no apiary', async ({ page, mount }) => {
  await page.route('**/api/apiaries', route =>
    route.fulfill({ json: { apiaries: [], pendingMemberships: 0 } }),
  );
  await mount(STORY, { activeApiaryId: null });
  await expect(page.getByText('No apiary selected')).toBeVisible();
});
