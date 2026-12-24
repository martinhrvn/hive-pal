import { expect, type Page, test } from '@playwright/test';

const STORY =
  'pages/inspection/components/inspection-form/actions/treatment/TreatmentFormStory';

const THYMOL = { id: 'thymol-id', name: 'Thymol', defaultUnit: 'g' };

const mockApi = async (
  page: Page,
  { products = [THYMOL], units = 'metric', productsDelay = 0 } = {},
) => {
  // Preferences are only fetched for a signed-in user
  await page.route('**/api/auth/get-session', route =>
    route.fulfill({
      json: {
        session: { id: 's1', userId: 'u1' },
        user: { id: 'u1', email: 'test@example.com' },
      },
    }),
  );
  await page.route('**/api/users/preferences', route =>
    route.fulfill({ json: { units } }),
  );
  await page.route('**/api/treatment-products', async route => {
    await new Promise(resolve => setTimeout(resolve, productsDelay));
    await route.fulfill({ json: products });
  });
};

const save = async (page: Page) => {
  await page.getByRole('button', { name: 'Save' }).click();
  return JSON.parse((await page.getByTestId('saved').textContent()) ?? '');
};

const treatment = {
  type: 'TREATMENT',
  treatmentType: 'Thymol',
  productId: 'thymol-id',
  amount: 100,
  unit: 'ml',
};

test('edits an imperial amount in the unit it is shown in', async ({
  page,
  mount,
}) => {
  await mockApi(page, { units: 'imperial' });
  await mount(STORY, { action: treatment });
  const amount = page.getByRole('spinbutton', { name: 'Amount' });
  await expect(amount).toHaveValue('3.4');
  // Left alone, it is saved exactly as it was
  expect((await save(page)).amount).toBe(100);

  await amount.fill('2');
  expect((await save(page)).amount).toBeCloseTo(59.15, 1);
});

test('keeps the name and link of a product missing from the catalog', async ({
  page,
  mount,
}) => {
  await mockApi(page);
  await mount(STORY, {
    action: { ...treatment, treatmentType: 'Shared mix', productId: 'gone' },
  });
  await expect(page.getByTestId('treatment-product-select')).toHaveText(
    'Shared mix',
  );
  expect(await save(page)).toMatchObject({
    treatmentType: 'Shared mix',
    productId: 'gone',
  });
});

test('links a product by name once the catalog has loaded', async ({
  page,
  mount,
}) => {
  await mockApi(page, { productsDelay: 500 });
  await mount(STORY, { action: { ...treatment, productId: null } });
  await expect(page.getByTestId('treatment-product-select')).toHaveText(
    'Thymol',
  );
  expect((await save(page)).productId).toBe('thymol-id');
});

test('Save is disabled until a product is picked', async ({ page, mount }) => {
  await mockApi(page);
  await mount(STORY);
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  await page.getByLabel('Treatment Type').click();
  await page.getByRole('option', { name: 'Thymol' }).click();
  await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled();
});

test.describe('end of treatment', () => {
  const date = '2026-06-10T15:30:00.000Z';

  test('can be the start day but no day before it', async ({ page, mount }) => {
    await page.clock.setFixedTime(new Date(date));
    await mockApi(page);
    await mount(STORY, { action: treatment, date });
    await page.getByLabel('End of treatment (optional)').click();
    await expect(
      page.getByRole('button', { name: /June 9th, 2026/ }),
    ).toBeDisabled();
    await page.getByRole('button', { name: /June 10th, 2026/ }).click();
    await page.keyboard.press('Escape');
    const { endDate } = await save(page);
    expect(new Date(endDate).getTime()).toBeGreaterThan(
      new Date(date).getTime(),
    );
  });

  test('before the start blocks saving and says why', async ({
    page,
    mount,
  }) => {
    await mockApi(page);
    await mount(STORY, {
      action: { ...treatment, endDate: '2026-06-08T12:00:00.000Z' },
      date,
    });
    await expect(
      page.getByText('The treatment cannot end before it starts.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
