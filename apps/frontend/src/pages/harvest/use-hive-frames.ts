import { useState } from 'react';

/** Frames taken per selected hive, keyed by hive id. */
export type HiveFrames = ReadonlyMap<string, number>;

/** The hives picked for a harvest; a frame count of undefined deselects one. */
export const useHiveFrames = (initial?: () => HiveFrames) => {
  const [hiveFrames, setHiveFrames] = useState<HiveFrames>(
    initial ?? (() => new Map()),
  );

  const setFrames = (hiveId: string, frames: number | undefined) =>
    setHiveFrames(previous => {
      const next = new Map(previous);
      if (frames === undefined) next.delete(hiveId);
      else next.set(hiveId, frames);
      return next;
    });

  return [hiveFrames, setFrames] as const;
};

export const toHarvestHives = (hiveFrames: HiveFrames) =>
  Array.from(hiveFrames, ([hiveId, framesTaken]) => ({ hiveId, framesTaken }));
