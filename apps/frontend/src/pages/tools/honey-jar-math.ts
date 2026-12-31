/** Honey with ~18% water weighs about 1.42 kg per litre. */
const HONEY_GRAMS_PER_ML = 1.42;

export interface JarFill {
  readonly jars: number;
  /** Honey left once every jar is full. */
  readonly leftoverGrams: number;
}

/** Honey that ends up in jars after the share lost in tanks, filters etc. */
export const usableHoneyGrams = (
  honeyGrams: number,
  lossPercent: number,
): number => honeyGrams * (1 - lossPercent / 100);

/**
 * Share of a jar that may be missing in the last one. Converting pounds and
 * ounces to grams is slightly off, which must not cost a jar.
 */
const JAR_TOLERANCE = 0.001;

/** Full jars from an amount of honey. */
export function fillJars(usableGrams: number, jarGrams: number): JarFill {
  if (jarGrams <= 0 || usableGrams <= 0) return { jars: 0, leftoverGrams: 0 };
  const jars = Math.floor(usableGrams / jarGrams + JAR_TOLERANCE);
  return { jars, leftoverGrams: Math.max(0, usableGrams - jars * jarGrams) };
}

/** Volume a weight of honey takes up, to pick a jar that is big enough. */
export const honeyVolumeMl = (grams: number): number =>
  grams / HONEY_GRAMS_PER_ML;
