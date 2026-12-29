import { expect, test } from '@playwright/test';

const STORY = 'pages/tools/tool-pages';

test.describe('varroa calculator', () => {
  test('compares the count to the threshold', async ({ page, mount }) => {
    await mount(`${STORY}/VarroaCalculator`);
    await expect(page.getByText('Enter your count')).toBeVisible();

    await page.getByLabel('Mites counted').fill('9');
    await expect(page.getByText('3% infestation')).toBeVisible();
    await expect(page.getByText('At or above the threshold')).toBeVisible();

    await page.getByLabel('Treatment threshold').fill('8');
    await expect(page.getByText('Below the threshold')).toBeVisible();
  });

  test('keeps a separate threshold for a sticky board', async ({
    page,
    mount,
  }) => {
    await mount(`${STORY}/VarroaCalculator`);
    await page.getByLabel('Mites counted').fill('18');
    await page.getByRole('checkbox', { name: 'Natural drop' }).click();

    await expect(page.getByLabel('Treatment threshold')).toHaveValue('10');
    await expect(page.getByText('6 mites/day')).toBeVisible();
    await expect(page.getByText('Getting close')).toBeVisible();
  });

  test('lowers the threshold outside summer', async ({ page, mount }) => {
    await mount(`${STORY}/VarroaCalculator`);
    const threshold = page.getByLabel('Treatment threshold');
    const lateSummer = page.getByRole('checkbox', { name: 'Late summer' });
    await page.getByLabel('Mites counted').fill('6');
    await expect(page.getByText('Getting close')).toBeVisible();

    await lateSummer.click();
    await expect(threshold).toHaveValue('2');
    await expect(page.getByText('At or above the threshold')).toBeVisible();

    // The season also applies to a sticky board, and a typed value wins.
    await page.getByRole('checkbox', { name: 'Natural drop' }).click();
    await expect(threshold).toHaveValue('5');
    await expect(lateSummer).toBeChecked();
    await threshold.fill('7');
    await expect(lateSummer).not.toBeChecked();
  });

  test('offers sign-up to visitors only', async ({ page, mount }) => {
    await mount(`${STORY}/VarroaCalculator`);
    await expect(
      page.getByRole('link', { name: 'Track my mite counts' }),
    ).toHaveAttribute('href', '/register');

    await mount(`${STORY}/VarroaCalculatorSignedIn`);
    await expect(page.getByLabel('Mites counted')).toBeVisible();
    await expect(page.getByTestId('tool-signup-card')).toHaveCount(0);
  });
});

test.describe('winter feed calculator', () => {
  test('feeds the difference and converts units', async ({ page, mount }) => {
    await mount(`${STORY}/WinterFeed`);
    await page.getByRole('checkbox', { name: 'Enter weight' }).click();
    // A decimal comma is accepted too.
    await page.getByLabel('Weight of stores').fill('7,5');
    await page.getByLabel('Colonies to feed').fill('2');
    await expect(page.getByText('12.5 kg').first()).toBeVisible();
    await expect(page.getByText('dissolve 25 kg of sugar')).toBeVisible();

    await page.getByRole('checkbox', { name: 'Imperial' }).click();
    await expect(page.getByLabel('Target per colony')).toHaveValue('45');
    await expect(page.getByLabel('Weight of stores')).toHaveValue('16.5');
  });

  test('leaves a climate preset once a target is typed', async ({
    page,
    mount,
  }) => {
    await mount(`${STORY}/WinterFeed`);
    const preset = page.getByRole('checkbox', { name: 'Moderate winter' });
    await expect(preset).toBeChecked();

    const target = page.getByLabel('Target per colony');
    await target.fill('');
    await expect(preset).not.toBeChecked();
    await expect(target).toHaveValue('');
    await expect(page.getByText('Fill in the target')).toBeVisible();

    await target.fill('9');
    await expect(
      page.getByText('already has the stores', { exact: false }),
    ).toHaveCount(0);
  });
});

test('queen colors follow the year', async ({ page, mount }) => {
  await mount(`${STORY}/QueenColors`);
  await page.getByLabel('Year').fill('2027');
  await expect(page.getByText('Also used in 2022 and 2032')).toBeVisible();
  await expect(
    page.getByRole('row', { name: 'Yellow 2 or 7' }),
  ).toHaveAttribute('data-state', 'selected');
});

test('honey jars switch to ounces', async ({ page, mount }) => {
  await mount(`${STORY}/HoneyJars`);
  await expect(page.getByText('39', { exact: true }).first()).toBeVisible();
  await page.getByRole('checkbox', { name: 'Imperial' }).click();
  await page.getByLabel('Amount of honey').fill('60');
  await expect(page.getByText('58', { exact: true }).first()).toBeVisible();
});

test('the split plan follows the queen source and date', async ({
  page,
  mount,
}) => {
  await page.clock.setFixedTime(new Date(2027, 4, 1, 12));
  await mount(`${STORY}/SplitPlanner`);
  await expect(page.getByText('Day 24–31')).toBeVisible();

  await page.getByRole('checkbox', { name: 'Mated queen' }).click();
  await expect(page.getByText('Day 7–10')).toBeVisible();

  await page.getByLabel('Date of split').click();
  await page.getByRole('button', { name: /May 10/ }).click();
  await expect(page.getByText('Mon, May 17, 2027')).toBeVisible();
});

test('the queen calendar plans backward', async ({ page, mount }) => {
  await page.clock.setFixedTime(new Date(2027, 4, 1, 12));
  await mount(`${STORY}/QueenRearing`);
  await page.getByRole('checkbox', { name: 'Day queens emerge' }).click();
  await page.getByLabel('Day queens emerge').last().click();
  await page.getByRole('button', { name: /May 20/ }).click();
  const graft = page.getByRole('listitem').filter({ hasText: 'Graft the' });
  await expect(graft).toContainText('Sat, May 8, 2027');
});
