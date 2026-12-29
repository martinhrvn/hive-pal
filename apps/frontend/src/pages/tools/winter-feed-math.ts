import { syrupForSugar, type SyrupBatch, type SyrupRatio } from './syrup-math';

export type WinterClimate = 'mild' | 'moderate' | 'cold';

/**
 * Stores a colony should go into winter with, in kg and in the round pound
 * figures beekeepers use. The lower two cover Central European advice
 * (15-20 kg); the highest follows guidance for northern US states (~90 lb).
 * They are starting points: the page lets people enter their local figure.
 */
export const WINTER_STORES_TARGET: Record<
  WinterClimate,
  { readonly metric: number; readonly imperial: number }
> = {
  mild: { metric: 15, imperial: 35 },
  moderate: { metric: 20, imperial: 45 },
  cold: { metric: 40, imperial: 90 },
};

export const WINTER_CLIMATES = Object.keys(
  WINTER_STORES_TARGET,
) as WinterClimate[];

/**
 * Stores gained per kg of sugar fed. Inverted sugar is stored with some water,
 * but the bees burn a share while processing it; counting 1:1 is on the safe
 * side.
 */
const STORES_PER_SUGAR = 1;

/** Zander: 125 g of feed per 1/8 comb side (Aumeier), 16 eighths per frame. */
const ZANDER_AREA_MM2 = 420 * 220;
const ZANDER_FULL_FRAME_KG = (125 * 16) / 1000;

const fullFrameKg = (widthMm: number, heightMm: number) =>
  (ZANDER_FULL_FRAME_KG * widthMm * heightMm) / ZANDER_AREA_MM2;

/** Stores in one frame capped on both sides, scaled by comb area. */
export const STORES_FRAMES = [
  { id: 'langstrothDeep', kg: fullFrameKg(448, 232) },
  { id: 'langstrothMedium', kg: fullFrameKg(448, 159) },
  { id: 'dadant', kg: fullFrameKg(448, 285) },
  { id: 'zander', kg: ZANDER_FULL_FRAME_KG },
  { id: 'dnm', kg: fullFrameKg(370, 223) },
  { id: 'national', kg: fullFrameKg(356, 216) },
  { id: 'czechSlovak', kg: fullFrameKg(390, 240) },
] as const;

export type StoresFrameId = (typeof STORES_FRAMES)[number]['id'];

export const storesInFrames = (
  frameId: StoresFrameId,
  frames: number,
): number => STORES_FRAMES.find(f => f.id === frameId)!.kg * frames;

export interface WinterFeedPlan {
  /** Stores still missing in each colony. */
  readonly missingKg: number;
  readonly sugarPerHiveKg: number;
  readonly perHive: SyrupBatch;
  readonly total: SyrupBatch;
}

/** What to feed so every colony reaches the target. */
export function winterFeedPlan({
  targetKg,
  currentKg,
  hives,
  ratio,
}: {
  targetKg: number;
  currentKg: number;
  hives: number;
  ratio: SyrupRatio;
}): WinterFeedPlan {
  const missingKg = Math.max(0, targetKg - currentKg);
  const sugarPerHiveKg = missingKg / STORES_PER_SUGAR;
  return {
    missingKg,
    sugarPerHiveKg,
    perHive: syrupForSugar(sugarPerHiveKg * 1000, ratio),
    total: syrupForSugar(sugarPerHiveKg * 1000 * hives, ratio),
  };
}
