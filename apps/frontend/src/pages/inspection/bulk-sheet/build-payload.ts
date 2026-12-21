import type { CreateInspection } from 'shared-schemas';
import { getModeSpecificObservations } from '@/pages/inspection/components/inspection-form/mode-behavior';
import type { InspectionMode, SheetObservations, SheetRow } from './columns';

export interface SheetHeader {
  date: Date;
  isAllDay: boolean;
  temperature: number | null;
  weatherConditions: string | null;
}

const compactObservations = (
  observations: SheetObservations,
): SheetObservations =>
  Object.fromEntries(
    Object.entries(observations).filter(([, value]) => value != null),
  ) as SheetObservations;

/** A row counts as filled once any observation or the notes are set. */
export const isRowFilled = (row: SheetRow | undefined): boolean =>
  !!row &&
  (Object.keys(compactObservations(row.observations)).length > 0 ||
    !!row.notes?.trim());

/**
 * Turns one sheet row into a create-inspection payload. Shared header values
 * (date, time, weather) apply to every row; observations are trimmed to the
 * fields the apiary's inspection mode records, as the full form does.
 */
export const buildSheetInspectionPayload = ({
  hiveId,
  row,
  header,
  mode,
  totalFrames,
}: {
  hiveId: string;
  row: SheetRow;
  header: SheetHeader;
  mode: InspectionMode;
  /** Brood frame total from the hive's boxes (data-driven mode only). */
  totalFrames?: number | null;
}): CreateInspection => ({
  hiveId,
  date: header.date.toISOString(),
  isAllDay: header.isAllDay,
  temperature: header.temperature,
  weatherConditions: header.weatherConditions,
  notes: row.notes?.trim() || null,
  observations: getModeSpecificObservations(
    compactObservations(row.observations),
    mode === 'subjective',
    totalFrames,
  ),
  actions: [],
});
