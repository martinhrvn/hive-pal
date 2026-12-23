import { expect, test } from '@playwright/test';

test('lists the record details a treatment has', async ({ page, mount }) => {
  await mount('pages/inspection/components/actions-card/ActionsCardStory', {
    actions: [
      {
        id: 'a1',
        hiveId: 'hive-1',
        type: 'TREATMENT',
        date: '2026-06-01T10:00:00.000Z',
        details: {
          type: 'TREATMENT',
          product: 'Apiguard',
          quantity: 50,
          unit: 'g',
          endDate: '2026-06-29T12:00:00.000Z',
          batchNumber: 'LOT-42',
          prescribingVet: 'Dr. Bee',
        },
      },
    ],
  });
  await expect(page.getByText('until 06/29/2026')).toBeVisible();
  await expect(page.getByRole('term')).toHaveText([
    'Batch number',
    'Prescribing vet',
  ]);
  await expect(page.getByRole('definition')).toHaveText(['LOT-42', 'Dr. Bee']);
});
