import { describe, expect, it } from 'vitest';
import { harvestExportSchema } from 'shared-schemas';
import {
  toTraceabilityData,
  toTraceabilityJson,
} from '../harvests/harvest-traceability';

const base = {
  id: '11111111-1111-4111-8111-111111111111',
  date: '2026-07-01T10:00:00.000Z',
  status: 'COMPLETED',
};

describe('harvest traceability in account archives', () => {
  it('round-trips traceability', () => {
    const columns = {
      moisture: 0,
      honeyType: null,
      bestBefore: new Date('2028-06-30'),
    };
    const archived = harvestExportSchema.parse({
      ...base,
      ...toTraceabilityJson({ ...columns, lot: { number: 'L-1' } }),
    });
    expect(archived.lotNumber).toBe('L-1');
    expect(toTraceabilityData(archived)).toEqual(columns);
  });

  it('accepts archives made before the fields existed', () => {
    const archived = harvestExportSchema.parse(base);
    expect(Object.values(toTraceabilityData(archived))).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('rejects a wrongly typed field', () => {
    const result = harvestExportSchema.safeParse({ ...base, moisture: 'wet' });
    expect(result.success).toBe(false);
  });
});
