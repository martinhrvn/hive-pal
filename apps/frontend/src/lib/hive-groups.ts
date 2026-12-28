import type { ApiaryResponse, HiveResponse } from 'shared-schemas';

type PickerApiary = Pick<ApiaryResponse, 'id' | 'name' | 'role'>;
type PickerHive = Pick<HiveResponse, 'id' | 'name' | 'apiaryId'>;

export type HiveGroup = {
  apiary: PickerApiary;
  hives: PickerHive[];
};

// Hives are often numbered: "Hive 2" comes before "Hive 10".
const naturalOrder = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});
const byName = (a: { name: string }, b: { name: string }) =>
  naturalOrder.compare(a.name, b.name);

/**
 * Hives by apiary, for picking one: the active apiary first, then the others
 * by name. Apiaries with nothing to pick are left out.
 */
export const groupHivesByApiary = ({
  hives,
  apiaries,
  activeApiaryId,
  editableOnly = false,
  excludeHiveId,
}: {
  hives: readonly PickerHive[];
  apiaries: readonly PickerApiary[];
  activeApiaryId: string | null;
  /** Leave out apiaries the user can only view. */
  editableOnly?: boolean;
  excludeHiveId?: string | null;
}): HiveGroup[] => {
  const hivesByApiary = new Map<string, PickerHive[]>();
  for (const hive of hives) {
    if (!hive.apiaryId || hive.id === excludeHiveId) continue;
    const group = hivesByApiary.get(hive.apiaryId);
    if (group) group.push(hive);
    else hivesByApiary.set(hive.apiaryId, [hive]);
  }

  const activeFirst = (apiary: PickerApiary) =>
    apiary.id === activeApiaryId ? 0 : 1;

  return apiaries
    .filter(apiary => !editableOnly || apiary.role !== 'VIEWER')
    .flatMap(apiary => {
      const group = hivesByApiary.get(apiary.id);
      return group ? [{ apiary, hives: group.sort(byName) }] : [];
    })
    .sort(
      (a, b) =>
        activeFirst(a.apiary) - activeFirst(b.apiary) ||
        byName(a.apiary, b.apiary),
    );
};
