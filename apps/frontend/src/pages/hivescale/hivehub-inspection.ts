import { useState } from 'react';
import {
  useHiveScaleInspectionStatus,
  type HiveScaleDevice,
  type HiveScaleInspection,
} from '@/api/hooks/useHiveScale';

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const formatInspectionTime = (iso: string | null | undefined) =>
  iso ? dateTimeFormat.format(new Date(iso)) : '—';

export const canControlInspection = (device: HiveScaleDevice | undefined) =>
  device?.role === 'owner' || device?.role === 'admin';

/** Empty or missing hive list means the whole hub. */
export const inspectionCoversSlot = (
  inspection: HiveScaleInspection | null | undefined,
  slot: number,
) => !inspection?.hives?.length || inspection.hives.includes(slot);

/**
 * Inspection status that polls faster while an inspection is open or waiting
 * for the hub: that is when the beekeeper is standing at the hive watching it.
 */
export const useHiveHubInspectionStatus = (
  deviceId: string | undefined,
  options: { enabled?: boolean } = {},
) => {
  const [fast, setFast] = useState(false);
  const status = useHiveScaleInspectionStatus(deviceId, {
    enabled: options.enabled,
    refetchInterval: fast ? 15000 : undefined,
  });
  const shouldBeFast = !!(status.data?.active || status.data?.pending);
  if (shouldBeFast !== fast) setFast(shouldBeFast);
  return status;
};
