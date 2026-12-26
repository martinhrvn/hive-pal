import { HiveStatus } from 'shared-schemas';

/** Takes a hive off the apiary layout grid. */
export const OFF_LAYOUT = { positionRow: null, positionCol: null } as const;

/**
 * Columns to write for a status change. An archived hive gives up its cell: it
 * is hidden from the layout, so another hive can be placed there meanwhile.
 */
export const hiveStatusData = (status: HiveStatus) => ({
  status,
  ...(status === HiveStatus.ARCHIVED && OFF_LAYOUT),
});
