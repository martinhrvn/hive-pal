import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Europe/Bratislava' });

for (const format of ['csv', 'pdf']) {
  test(`exports ${format} with dates in the user's time zone`, async ({
    page,
    mount,
  }) => {
    await page.route(/^[^?]*:\d+\/api\//, route =>
      route.fulfill({ status: 404 }),
    );
    await page.route('**/api/apiaries', route => route.fulfill({ json: [] }));
    await mount('pages/reports/reports-page/Page');

    const request = page.waitForRequest(`**/api/reports/export/${format}**`);
    await page
      .getByRole('button', { name: new RegExp(format, 'i') })
      .first()
      .click();

    const { searchParams } = new URL((await request).url());
    expect(searchParams.get('timeZone')).toBe('Europe/Bratislava');
  });
}
