import { useCallback, useEffect, useState } from 'react';
import {
  defaultVisibleColumns,
  type InspectionMode,
  type SheetColumnKey,
  type SheetRow,
} from './columns';

// Bump the version when the stored shapes change; old entries are then ignored.
const STORAGE_PREFIX = 'hive-pal:bulk-inspection:v1';

// Storage can be missing (prerender) or throw (private mode, blocked site
// data), so every access falls back to the default.
const readJson = <T>(key: string, fallback: T): T => {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : (JSON.parse(stored) as T);
  } catch {
    return fallback;
  }
};

const writeJson = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not persisted; the in-memory value still applies for this session.
  }
};

export interface WeatherOverride {
  temperature: number | null;
  weatherConditions: string | null;
}

export interface SheetDraft {
  rows: Record<string, SheetRow>;
  /** ISO timestamp shared by every inspection in the sheet. */
  date: string;
  isAllDay: boolean;
  /** Set once the user edits the weather; null means use the weather data. */
  weatherOverride: WeatherOverride | null;
}

export const emptyDraft = (): SheetDraft => ({
  rows: {},
  date: new Date().toISOString(),
  isAllDay: false,
  weatherOverride: null,
});

const isSheetDraft = (value: unknown): value is SheetDraft => {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<SheetDraft>;
  return (
    typeof draft.rows === 'object' &&
    draft.rows !== null &&
    typeof draft.date === 'string' &&
    !Number.isNaN(Date.parse(draft.date)) &&
    typeof draft.isAllDay === 'boolean'
  );
};

/**
 * The sheet's unsaved entries, kept in localStorage per apiary so a reload or
 * a detour to another page doesn't lose a table's worth of typing. Mount the
 * owner with `key={apiaryId}` so switching apiaries re-reads the draft.
 */
export const useSheetDraft = (apiaryId: string) => {
  const storageKey = `${STORAGE_PREFIX}:draft:${apiaryId}`;
  const [draft, setDraft] = useState<SheetDraft>(() => {
    const stored = readJson<Partial<SheetDraft> | null>(storageKey, null);
    return isSheetDraft(stored) ? stored : emptyDraft();
  });

  useEffect(() => {
    const hasContent =
      Object.keys(draft.rows).length > 0 || draft.weatherOverride !== null;
    writeJson(storageKey, hasContent ? draft : null);
  }, [storageKey, draft]);

  return [draft, setDraft] as const;
};

/** Visible sheet columns, remembered per inspection mode. */
export const useSheetColumns = (mode: InspectionMode) => {
  const storageKey = `${STORAGE_PREFIX}:columns:${mode}`;
  const [visible, setVisible] = useState<SheetColumnKey[]>(() => {
    const stored = readJson<unknown>(storageKey, null);
    return Array.isArray(stored)
      ? (stored.filter(k => typeof k === 'string') as SheetColumnKey[])
      : defaultVisibleColumns(mode);
  });

  const toggle = useCallback(
    (key: SheetColumnKey, show: boolean) => {
      setVisible(prev => {
        const next = show
          ? [...prev.filter(k => k !== key), key]
          : prev.filter(k => k !== key);
        writeJson(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

  return [visible, toggle] as const;
};

/**
 * Hives left out of the apiary's sheet, kept per apiary. Stored as exclusions
 * so every hive, including ones added later, starts in the sheet.
 */
export const useSheetExcludedHives = (apiaryId: string) => {
  const storageKey = `${STORAGE_PREFIX}:excluded:${apiaryId}`;
  const [excluded, setExcludedState] = useState<ReadonlySet<string>>(() => {
    const stored = readJson<unknown>(storageKey, null);
    return new Set(
      Array.isArray(stored)
        ? stored.filter((id): id is string => typeof id === 'string')
        : [],
    );
  });

  const setExcluded = useCallback(
    (next: ReadonlySet<string>) => {
      setExcludedState(next);
      writeJson(storageKey, next.size > 0 ? [...next] : null);
    },
    [storageKey],
  );

  return [excluded, setExcluded] as const;
};
