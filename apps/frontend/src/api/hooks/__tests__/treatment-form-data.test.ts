import { describe, expect, it } from 'vitest';
import { ActionType, type TreatmentActionDetails } from 'shared-schemas';
import { treatmentFormData } from '../useInspections';

const details = (quantity: number, unit: string): TreatmentActionDetails => ({
  type: ActionType.TREATMENT,
  product: 'Thymol',
  quantity,
  unit,
});

// The API returns amounts in the user's units; the form and the API's input
// use ml, g and pcs.
describe('treatmentFormData', () => {
  it.each([
    [2, 'fl oz', 59.15, 'ml'],
    [1.5, 'qt', 1419.53, 'ml'],
    [1, 'gal', 3785.41, 'ml'],
    [0.5, 'L', 500, 'ml'],
    [2, 'oz', 56.7, 'g'],
    [25, 'ml', 25, 'ml'],
    [50, 'g', 50, 'g'],
    [2, 'pcs', 2, 'pcs'],
  ])('%s %s -> %s %s', (quantity, unit, amount, storageUnit) => {
    expect(treatmentFormData(details(quantity, unit), null)).toMatchObject({
      amount,
      unit: storageUnit,
    });
  });
});
