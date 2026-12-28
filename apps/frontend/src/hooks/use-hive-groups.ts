import { useMemo } from 'react';
import { useApiaries, useHives } from '@/api/hooks';
import { useApiaryStore } from '@/hooks/use-apiary';
import { groupHivesByApiary } from '@/lib/hive-groups';

/**
 * Where hives may be picked from: the apiary (or apiaries) being viewed, or
 * every apiary the user can edit.
 */
export type HiveScope = 'selected' | 'editable';

/** The hives to pick from, grouped by apiary. */
export const useHiveGroups = ({
  scope = 'selected',
  excludeHiveId,
}: {
  scope?: HiveScope;
  excludeHiveId?: string | null;
}) => {
  const activeApiaryId = useApiaryStore(state => state.activeApiaryId);
  const editableOnly = scope === 'editable';
  const hivesQuery = useHives(editableOnly ? { allApiaries: true } : undefined);
  const apiariesQuery = useApiaries();

  const { data: hives } = hivesQuery;
  const { data: apiaries } = apiariesQuery;
  const groups = useMemo(
    () =>
      groupHivesByApiary({
        hives: hives ?? [],
        apiaries: apiaries ?? [],
        activeApiaryId,
        editableOnly,
        excludeHiveId,
      }),
    [hives, apiaries, activeApiaryId, editableOnly, excludeHiveId],
  );

  return {
    groups,
    // Naming the only apiary, when it is the one being viewed, adds nothing.
    showApiaries:
      groups.length > 1 ||
      (groups.length === 1 && groups[0].apiary.id !== activeApiaryId),
    isLoading: hivesQuery.isLoading || apiariesQuery.isLoading,
    isError: hivesQuery.isLoadingError || apiariesQuery.isLoadingError,
    refetch: () => {
      if (hivesQuery.isLoadingError) void hivesQuery.refetch();
      if (apiariesQuery.isLoadingError) void apiariesQuery.refetch();
    },
  };
};
