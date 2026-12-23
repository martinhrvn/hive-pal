import { UpdateHarvestTraceability } from 'shared-schemas';

interface TraceabilityRow {
  lotNumber: string | null;
  moisture: number | null;
  honeyType: string | null;
  bestBefore: Date | null;
}

export interface TraceabilityJson extends Omit<TraceabilityRow, 'bestBefore'> {
  /** Calendar date, YYYY-MM-DD. */
  bestBefore: string | null;
}

export const toTraceabilityJson = (row: TraceabilityRow): TraceabilityJson => ({
  lotNumber: row.lotNumber,
  moisture: row.moisture,
  honeyType: row.honeyType,
  bestBefore: row.bestBefore?.toISOString().slice(0, 10) ?? null,
});

/** Prisma data: undefined leaves a column unchanged, null clears it. */
export const toTraceabilityData = (input: UpdateHarvestTraceability) => ({
  lotNumber: input.lotNumber,
  moisture: input.moisture,
  honeyType: input.honeyType,
  // A date-only string is parsed as UTC midnight, which is what DATE stores.
  bestBefore: input.bestBefore
    ? new Date(input.bestBefore)
    : (input.bestBefore as null | undefined),
});
