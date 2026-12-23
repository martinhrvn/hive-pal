import { expect, test } from '@playwright/test';

test('edits the varroa thresholds and turns alerts off when emptied', async ({
  page,
  mount,
}) => {
  const saved: unknown[] = [];
  await page.route('**/api/apiaries/*', async route => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    saved.push(route.request().postDataJSON());
    await route.fulfill({ json: {} });
  });
  await mount('pages/apiaries/components/apiary-varroa-settings/Defaults');

  const percent = page.getByLabel('Infestation threshold (%)');
  const perDay = page.getByLabel('Natural drop threshold (mites/day)');
  const reminder = page.getByLabel('Remind me to count after (days)');
  await expect(percent).toHaveValue('3');
  await expect(perDay).toHaveValue('10');
  await expect(reminder).toHaveValue('');
  await page.screenshot({ path: 'test-results/apiary-varroa-settings.png' });

  await percent.fill('2.5');
  await perDay.fill('');
  await reminder.fill('30');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect
    .poll(() => saved)
    .toEqual([
      {
        settings: {
          varroa: {
            thresholdPercent: 2.5,
            thresholdPerDay: null,
            reminderDays: 30,
          },
        },
      },
    ]);
});
