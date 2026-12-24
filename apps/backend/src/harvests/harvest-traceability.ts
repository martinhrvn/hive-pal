import { UpdateHarvestTraceability } from 'shared-schemas';

interface TraceabilityRow {
  lot: { number: string } | null;
  moisture: number | null;
  honeyType: string | null;
  bestBefore: Date | null;
}

export interface TraceabilityJson extends Omit<
  TraceabilityRow,
  'lot' | 'bestBefore'
> {
  lotNumber: string | null;
  /** Calendar date, YYYY-MM-DD. */
  bestBefore: string | null;
}

export const toTraceabilityJson = (row: TraceabilityRow): TraceabilityJson => ({
  lotNumber: row.lot?.number ?? null,
  moisture: row.moisture,
  honeyType: row.honeyType,
  bestBefore: row.bestBefore?.toISOString().slice(0, 10) ?? null,
});

/**
 * Prisma data: undefined leaves a column unchanged, null clears it. The lot
 * number is not a column; the lot it names has to be found or created.
 */
export const toTraceabilityData = (
  input: Omit<UpdateHarvestTraceability, 'lotNumber'>,
) => ({
  moisture: input.moisture,
  honeyType: input.honeyType,
  // A date-only string is parsed as UTC midnight, which is what DATE stores.
  bestBefore: input.bestBefore
    ? new Date(input.bestBefore)
    : (input.bestBefore as null | undefined),
});
