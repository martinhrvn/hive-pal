/** A harvest weight in the unit it was stored with; older ones have none. */
export const formatHarvestWeight = (
  weight: number | string,
  unit: string | undefined,
) => `${weight} ${unit || 'kg'}`;
