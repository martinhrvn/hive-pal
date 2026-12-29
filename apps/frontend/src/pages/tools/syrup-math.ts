export type SyrupRatio = '1:1' | '3:2' | '2:1';

/** Parts by weight. */
const RATIO_PARTS: Record<
  SyrupRatio,
  { readonly sugar: number; readonly water: number }
> = {
  '1:1': { sugar: 1, water: 1 },
  '3:2': { sugar: 3, water: 2 },
  '2:1': { sugar: 2, water: 1 },
};

/** 1 gram of dissolved sucrose occupies ~0.63 mL of volume. */
const ML_PER_GRAM_SUGAR = 0.63;

export interface SyrupBatch {
  readonly sugarGrams: number;
  readonly waterGrams: number;
  readonly waterLiters: number;
  readonly totalGrams: number;
  readonly syrupLiters: number;
}

const toBatch = (sugarGrams: number, waterGrams: number): SyrupBatch => ({
  sugarGrams,
  waterGrams,
  waterLiters: waterGrams / 1000,
  totalGrams: sugarGrams + waterGrams,
  syrupLiters: (waterGrams + sugarGrams * ML_PER_GRAM_SUGAR) / 1000,
});

/**
 * Sugar and water that together fill a container. For a sugar:water ratio r by
 * weight, volume = water + water × r × ML_PER_GRAM_SUGAR.
 */
export function syrupForVolume(liters: number, ratio: SyrupRatio): SyrupBatch {
  const { sugar, water } = RATIO_PARTS[ratio];
  const sugarPerWater = sugar / water;
  const waterGrams = (liters * 1000) / (1 + sugarPerWater * ML_PER_GRAM_SUGAR);
  return toBatch(waterGrams * sugarPerWater, waterGrams);
}

/** The syrup made from a given weight of sugar. */
export function syrupForSugar(
  sugarGrams: number,
  ratio: SyrupRatio,
): SyrupBatch {
  const { sugar, water } = RATIO_PARTS[ratio];
  return toBatch(sugarGrams, (sugarGrams * water) / sugar);
}
