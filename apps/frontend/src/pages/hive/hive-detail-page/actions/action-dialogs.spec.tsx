import { expect, test, type Page } from '@playwright/test';
import { ActionsSectionPageObject } from 'page-objects';

// Pin the zone so local wall-clock times map to predictable ISO strings.
test.use({ timezoneId: 'UTC' });

const captureSavedDate = async (page: Page, method: 'POST' | 'PUT') => {
  const dates: string[] = [];
  await page.route('**/api/actions**', async route => {
    if (route.request().method() !== method) return route.fallback();
    const body = route.request().postDataJSON() as { date: string };
    dates.push(body.date);
    await route.fulfill({ json: { id: 'action-1', ...body } });
  });
  return dates;
};

const addNote = async (page: Page) => {
  await new ActionsSectionPageObject(page).selectAction('Note');
  await page.getByLabel('Note Content').fill('Added super');
  await page.getByRole('button', { name: 'Save Note' }).click();
};

const pickDay = async (page: Page, label: RegExp) => {
  await page.getByLabel('Action Date').click();
  await page.getByRole('button', { name: label }).click();
  await page.keyboard.press('Escape');
};

test.describe('Edit action dialog (#230)', () => {
  test('changing the date keeps the original time', async ({ page, mount }) => {
    const saved = await captureSavedDate(page, 'PUT');
    await mount(
      'pages/hive/hive-detail-page/actions/action-dialogs/EditNoteAction',
    );

    await pickDay(page, /June 12th, 2026/);
    await page.getByRole('button', { name: 'Save Changes' }).click();

    await expect.poll(() => saved).toEqual(['2026-06-12T15:30:00.000Z']);
  });

  test('the time can be corrected', async ({ page, mount }) => {
    const saved = await captureSavedDate(page, 'PUT');
    await mount(
      'pages/hive/hive-detail-page/actions/action-dialogs/EditNoteAction',
    );

    await expect(page.getByLabel('Time')).toHaveValue('15:30');
    await page.getByLabel('Time').fill('08:15');
    await page.getByRole('button', { name: 'Save Changes' }).click();

    await expect.poll(() => saved).toEqual(['2026-06-10T08:15:00.000Z']);
  });
});

test.describe('Add action dialog (#230)', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-06-10T17:45:00.000Z'));
  });

  test('picking a date keeps the current time', async ({ page, mount }) => {
    const saved = await captureSavedDate(page, 'POST');
    await mount('pages/hive/hive-detail-page/actions/action-dialogs/AddAction');

    await pickDay(page, /June 8th, 2026/);
    await addNote(page);
    await page.getByRole('button', { name: 'Save Actions' }).click();

    await expect.poll(() => saved).toEqual(['2026-06-08T17:45:00.000Z']);
  });

  test('offers no box configuration (that belongs to the configurator)', async ({
    page,
    mount,
  }) => {
    await mount('pages/hive/hive-detail-page/actions/action-dialogs/AddAction');

    await expect(
      new ActionsSectionPageObject(page).getAction('Note'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Box Configuration' }),
    ).toHaveCount(0);
  });

  test('the time can be set explicitly', async ({ page, mount }) => {
    const saved = await captureSavedDate(page, 'POST');
    await mount('pages/hive/hive-detail-page/actions/action-dialogs/AddAction');

    await page.getByLabel('Time').fill('06:05');
    await addNote(page);
    await page.getByRole('button', { name: 'Save Actions' }).click();

    await expect.poll(() => saved).toEqual(['2026-06-10T06:05:00.000Z']);
  });
});

test('a split saves only its date and edited notes', async ({
  page,
  mount,
}) => {
  const bodies: unknown[] = [];
  await page.route('**/api/actions/**', async route => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: {} });
  });
  await mount(
    'pages/hive/hive-detail-page/actions/action-dialogs/EditSplitAction',
  );

  await expect(page.getByLabel('Notes')).toHaveValue('Moved 3 brood frames');
  await page.getByLabel('Notes').fill('  Moved 4 brood frames ');
  await page.getByRole('button', { name: 'Save Changes' }).click();

  await expect
    .poll(() => bodies)
    .toEqual([
      { date: '2026-06-10T09:00:00.000Z', notes: 'Moved 4 brood frames' },
    ]);
});

test.describe('Varroa count (#349)', () => {
  test('records an alcohol wash as % infestation', async ({ page, mount }) => {
    const saved: unknown[] = [];
    await page.route('**/api/actions**', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      const body = route.request().postDataJSON() as Record<string, unknown>;
      saved.push(body);
      await route.fulfill({ json: { id: 'action-1', ...body } });
    });
    await mount('pages/hive/hive-detail-page/actions/action-dialogs/AddAction');

    await new ActionsSectionPageObject(page).selectAction('Varroa count');
    await page.getByRole('checkbox', { name: 'Alcohol wash' }).click();

    // The how-to is folded until asked for.
    const guide = page.getByTestId('varroa-method-guide');
    await expect(guide.getByText(/70% alcohol/)).toBeHidden();
    await guide.getByRole('button', { name: /How it's done/ }).click();
    await expect(guide.getByText(/70% alcohol/)).toBeVisible();

    await expect(page.getByLabel('Bees in the sample')).toHaveValue('300');
    await page.getByLabel('Mites counted').fill('9');
    await expect(page.getByTestId('varroa-load')).toContainText(
      '3% infestation',
    );
    await page.screenshot({ path: 'test-results/varroa-count-form.png' });
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('button', { name: 'Save Actions' }).click();

    await expect
      .poll(() => saved)
      .toEqual([
        expect.objectContaining({
          type: 'VARROA_COUNT',
          details: {
            type: 'VARROA_COUNT',
            method: 'ALCOHOL_WASH',
            mites: 9,
            sampleSize: 300,
            days: null,
          },
        }),
      ]);
  });

  test('Save stays disabled until the count can be worked out', async ({
    page,
    mount,
  }) => {
    // Opened straight on the varroa form, as from the hive sidebar.
    await mount(
      'pages/hive/hive-detail-page/actions/action-dialogs/AddVarroaCount',
    );

    const save = page.getByRole('button', { name: 'Save', exact: true });
    await expect(save).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Natural drop' }).click();
    await expect(save).toBeDisabled();
    await page.getByLabel('Mites counted').fill('12');
    // Board days prefill to 3: 12 mites → 4/day.
    await expect(page.getByTestId('varroa-load')).toContainText('4');
    await expect(save).toBeEnabled();
  });

  test('Other gets no prefill', async ({ page, mount }) => {
    await mount(
      'pages/hive/hive-detail-page/actions/action-dialogs/AddVarroaCount',
    );

    await page.getByRole('checkbox', { name: 'Other' }).click();
    await expect(page.getByLabel('Bees in the sample')).toHaveValue('');
    await page.getByLabel('Mites counted').fill('5');
    await expect(
      page.getByRole('button', { name: 'Save', exact: true }),
    ).toBeDisabled();
  });
});

test('records a non-chemical varroa measure', async ({ page, mount }) => {
  const saved: unknown[] = [];
  await page.route('**/api/actions**', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON() as Record<string, unknown>;
    saved.push(body);
    await route.fulfill({ json: { id: 'action-1', ...body } });
  });
  await mount('pages/hive/hive-detail-page/actions/action-dialogs/AddAction');

  await new ActionsSectionPageObject(page).selectAction('Varroa control');
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toBeDisabled();

  // Only the measurements that fit the method are offered, and sent.
  await page.getByRole('checkbox', { name: /Brood break/ }).click();
  await expect(page.getByLabel('Brood frames')).toHaveCount(0);
  await page.getByLabel('Duration (days)').fill('25');
  await page.getByRole('checkbox', { name: 'Drone brood removal' }).click();
  await expect(page.getByLabel('Duration (days)')).toHaveCount(0);
  await page.getByLabel('Brood frames').fill('2');
  await page.screenshot({ path: 'test-results/varroa-control-form.png' });
  await save.click();
  await page.getByRole('button', { name: 'Save Actions' }).click();

  await expect
    .poll(() => saved)
    .toEqual([
      expect.objectContaining({
        type: 'VARROA_CONTROL',
        details: {
          type: 'VARROA_CONTROL',
          method: 'DRONE_BROOD_REMOVAL',
          frames: 2,
          days: null,
        },
      }),
    ]);
});

test('a treatment cannot be moved past its end', async ({ page, mount }) => {
  const saved = await captureSavedDate(page, 'PUT');
  await mount(
    'pages/hive/hive-detail-page/actions/action-dialogs/EditTreatmentAction',
  );

  await pickDay(page, /June 12th, 2026/);
  await expect(page.getByRole('alert')).toHaveText(
    'The treatment cannot end before it starts.',
  );
  await page.getByRole('button', { name: 'Save Changes' }).click();
  expect(saved).toEqual([]);

  await pickDay(page, /June 11th, 2026/);
  await page.getByLabel('Time').fill('08:00');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect.poll(() => saved).toEqual(['2026-06-11T08:00:00.000Z']);
});
