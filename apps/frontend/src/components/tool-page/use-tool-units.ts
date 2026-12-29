import { useState } from 'react';
import { useUnitFormat } from '@/hooks/use-unit-format';
import type { UnitPreference } from '@/utils/unit-conversion';

/** Units of a calculator: the user's preference until they pick others here. */
export function useToolUnits() {
  const { unitPreference } = useUnitFormat();
  const [picked, setPicked] = useState<UnitPreference>();
  return [picked ?? unitPreference, setPicked] as const;
}
