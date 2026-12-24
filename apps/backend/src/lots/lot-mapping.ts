import type { PublicLot, UpdateLot } from 'shared-schemas';
import { Prisma } from '@/prisma/client';

const KG_PER_LB = 0.45359237;

/** A calendar date, YYYY-MM-DD, as stored in a DATE column. */
const toDay = (date: Date | null): string | null =>
  date?.toISOString().slice(0, 10) ?? null;

/** Undefined leaves a column unchanged, null clears it. */
const toDate = (day: string | null | undefined) =>
  day ? new Date(day) : (day as null | undefined);

export const toLotData = (input: Omit<UpdateLot, 'number'>) => ({
  honeyType: input.honeyType,
  bestBefore: toDate(input.bestBefore),
  bottledAt: toDate(input.bottledAt),
  notes: input.notes,
});

interface Weighed {
  totalWeight: number | null;
  totalWeightUnit: string;
}

/** Sums weights in their own unit when they share one, otherwise in kg. */
export const sumWeights = (harvests: Weighed[]) => {
  const weighed = harvests.filter((h) => h.totalWeight !== null);
  const isAllLb =
    weighed.length > 0 && weighed.every((h) => h.totalWeightUnit === 'lb');
  const sum = weighed.reduce(
    (total, { totalWeight, totalWeightUnit }) =>
      total +
      (totalWeight ?? 0) *
        (totalWeightUnit === 'lb' && !isAllLb ? KG_PER_LB : 1),
    0,
  );
  return {
    totalWeight: weighed.length > 0 ? Math.round(sum * 10) / 10 : null,
    totalWeightUnit: isAllLb ? 'lb' : 'kg',
  };
};

export const PUBLIC_LOT_HARVEST_SELECT = {
  date: true,
  moisture: true,
  honeyType: true,
  apiary: { select: { name: true } },
} satisfies Prisma.HarvestSelect;

export const LOT_HARVEST_SELECT = {
  ...PUBLIC_LOT_HARVEST_SELECT,
  id: true,
  apiaryId: true,
  totalWeight: true,
  totalWeightUnit: true,
  _count: { select: { harvestHives: true } },
} satisfies Prisma.HarvestSelect;

type PublicHarvestRow = Prisma.HarvestGetPayload<{
  select: typeof PUBLIC_LOT_HARVEST_SELECT;
}>;

type HarvestRow = Prisma.HarvestGetPayload<{
  select: typeof LOT_HARVEST_SELECT;
}>;

/** Picks each public field by name, so new columns stay private. */
export const toPublicHarvest = (
  harvest: PublicHarvestRow,
): PublicLot['harvests'][number] => ({
  date: harvest.date.toISOString(),
  apiaryName: harvest.apiary.name,
  moisture: harvest.moisture,
  honeyType: harvest.honeyType,
});

export const toLotHarvest = (harvest: HarvestRow) => ({
  id: harvest.id,
  apiaryId: harvest.apiaryId,
  ...toPublicHarvest(harvest),
  weight: harvest.totalWeight,
  weightUnit: harvest.totalWeightUnit,
  hiveCount: harvest._count.harvestHives,
});

interface LotRow {
  number: string;
  honeyType: string | null;
  bestBefore: Date | null;
  bottledAt: Date | null;
}

export const toLotFields = (lot: LotRow) => ({
  number: lot.number,
  honeyType: lot.honeyType,
  bestBefore: toDay(lot.bestBefore),
  bottledAt: toDay(lot.bottledAt),
});

export const toLotDetails = (lot: LotRow & { harvests: Weighed[] }) => ({
  ...toLotFields(lot),
  ...sumWeights(lot.harvests),
});
