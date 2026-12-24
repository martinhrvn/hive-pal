import { expect, test } from '@playwright/test';

const STORY = 'components/breadcrumbs/AtPath';
const ID = '22222222-2222-4222-8222-222222222222';

test('leads from a lot back to lots and harvests', async ({ page, mount }) => {
  await mount(STORY, { path: `/harvests/lots/${ID}` });
  const trail = page.getByRole('navigation');
  await expect(trail).toHaveText('HarvestsLotsDetails');
  await expect(trail.getByRole('link', { name: 'Lots' })).toHaveAttribute(
    'href',
    '/harvests/lots',
  );
  await expect(trail.getByRole('link', { name: 'Harvests' })).toHaveAttribute(
    'href',
    '/harvests',
  );
});

test('shows an inspection under its hive', async ({ page, mount }) => {
  await mount(STORY, { path: `/inspections/${ID}`, withInspection: true });
  await expect(page.getByRole('navigation')).toHaveText(
    'HivesHive AInspectionsInspection from 07/01/2026',
  );
});

test('links nested pages to their own address', async ({ page, mount }) => {
  await mount(STORY, { path: `/hives/${ID}/edit` });
  const trail = page.getByRole('navigation');
  await expect(trail).toHaveText('HivesDetailsEdit');
  await expect(trail.getByRole('link', { name: 'Details' })).toHaveAttribute(
    'href',
    `/hives/${ID}`,
  );
});
