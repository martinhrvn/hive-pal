import { test, expect } from '@playwright/test';

const STORY = 'components/common/timeline-event-list';
const WITH_DETAILS = `${STORY}/InspectionWithDetails`;
const WITHOUT_DETAILS = `${STORY}/InspectionWithoutDetails`;

test('shows the inspection notes on the row', async ({ mount }) => {
  const component = await mount(WITH_DETAILS);

  await expect(component).toContainText(
    'Colony is building up fast and has drawn out the whole second box.',
  );
});

test('expands the inspection details without opening it', async ({
  mount,
  page,
}) => {
  const component = await mount(WITH_DETAILS);

  await expect(component.getByText('Health Scores')).toHaveCount(0);

  await page.getByRole('button', { name: 'Show details' }).click();

  await expect(component.getByText('Health Scores')).toBeVisible();
  await expect(component.getByText('21°C')).toBeVisible();
  await expect(component.getByText('Partly Cloudy')).toBeVisible();
  await expect(component.getByText('Queen Cells')).toBeVisible();
  await expect(component.getByText('Brood Pattern: Solid')).toBeVisible();
  await expect(component.getByText('Swarm cells: Yes')).toBeVisible();
  await expect(component.getByText('Needs Super')).toBeVisible();
  await expect(
    component.getByRole('link', { name: 'Open inspection' }),
  ).toHaveAttribute(
    'href',
    '/inspections/22222222-2222-4222-8222-222222222222',
  );
  await expect(page.getByTestId('opened-inspection')).toHaveText('');

  await page.getByRole('button', { name: 'Hide details' }).click();
  await expect(component.getByText('Health Scores')).toHaveCount(0);
});

test('still opens the inspection when the row is clicked', async ({
  mount,
  page,
}) => {
  const component = await mount(WITH_DETAILS);

  await component.getByText('Inspection', { exact: true }).click();
  await expect(page.getByTestId('opened-inspection')).toHaveText(
    '22222222-2222-4222-8222-222222222222',
  );
});

test('offers nothing to expand when the inspection has no details', async ({
  mount,
  page,
}) => {
  await mount(WITHOUT_DETAILS);

  await expect(page.getByRole('button', { name: 'Show details' })).toHaveCount(
    0,
  );
});

test('labels quick check tags like the inspection form does', async ({
  mount,
}) => {
  const component = await mount(`${STORY}/QuickCheckWithTags`);

  await expect(component.getByText('Varroa Mites Present')).toBeVisible();
  await expect(component.getByText('Low Stores')).toBeVisible();
});

test('opens the inspection from the keyboard', async ({ mount, page }) => {
  const component = await mount(WITH_DETAILS);

  await component.getByRole('button', { name: 'Inspection' }).press('Enter');
  await expect(page.getByTestId('opened-inspection')).toHaveText(
    '22222222-2222-4222-8222-222222222222',
  );
});

test('opens the inspection when the notes are clicked', async ({
  mount,
  page,
}) => {
  const component = await mount(WITH_DETAILS);

  // The title button covers the row, so the click lands on it, not on the text.
  await component
    .getByText('Colony is building up fast')
    .click({ force: true });
  await expect(page.getByTestId('opened-inspection')).not.toHaveText('');
});

for (const { role, queenDisposition, shown } of [
  { role: 'NEW', queenDisposition: 'STAYED_WITH_SOURCE', shown: true },
  { role: 'SOURCE', queenDisposition: 'STAYED_WITH_SOURCE', shown: false },
  { role: 'NEW', queenDisposition: 'MOVED_TO_NEW', shown: false },
  { role: 'SOURCE', queenDisposition: 'MOVED_TO_NEW', shown: true },
]) {
  test(`split entry (${role}, ${queenDisposition}) ${shown ? 'shows' : 'omits'} the new queen`, async ({
    mount,
  }) => {
    const component = await mount(`${STORY}/Split`, { role, queenDisposition });
    await expect(component).toContainText('Colony split');
    await expect(component.getByText('New queen: Queen cell')).toHaveCount(
      shown ? 1 : 0,
    );
  });
}
