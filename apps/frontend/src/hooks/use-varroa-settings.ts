import { useMemo } from 'react';
import { resolveVarroaSettings } from 'shared-schemas';
import { useApiaries, useHive } from '@/api/hooks';
import { useApiaryStore } from './use-apiary';

/**
 * Varroa alert thresholds of the hive's apiary, with defaults filled in.
 * Without a hive (e.g. Bulk Add) the selected apiary's apply, or the defaults
 * while viewing all apiaries.
 */
export const useVarroaSettings = (hiveId?: string | null) => {
  const { data: apiaries } = useApiaries();
  const { data: hive } = useHive(hiveId ?? '');
  const selectedApiaryId = useApiaryStore(state =>
    state.viewAllApiaries ? null : state.activeApiaryId,
  );
  const apiaryId = hiveId ? hive?.apiaryId : selectedApiaryId;
  const varroa = apiaries?.find(a => a.id === apiaryId)?.settings?.varroa;
  return useMemo(() => resolveVarroaSettings(varroa), [varroa]);
};
