import { useState } from 'react';
import { haveSameFrameSize, type Box } from 'shared-schemas';

const DEFAULT_FRAMES = 3;
const DEFAULT_BOX_CAPACITY = 10;

export type SourceBox = Box & { id: string };

const isSourceBox = (box: Box): box is SourceBox =>
  box.type === 'BROOD' && Boolean(box.id);

/**
 * The frames of a split: each one added to the new hive comes out of the
 * selected brood box of the old one, and goes back there when removed.
 */
export const useSplitFrames = (boxes: Box[]) => {
  const sources = boxes
    .filter(isSourceBox)
    .sort((a, b) => a.position - b.position);
  const initial = sources.find(b => b.frameCount > 0);

  const [selectedId, setSelectedId] = useState(initial?.id);
  const [taken, setTaken] = useState<Record<string, number>>(() =>
    initial
      ? { [initial.id]: Math.min(DEFAULT_FRAMES, initial.frameCount) }
      : {},
  );

  const takenFrom = (boxId?: string) => (boxId && taken[boxId]) || 0;
  const used = sources.filter(b => takenFrom(b.id) > 0);
  const total = used.reduce((sum, b) => sum + takenFrom(b.id), 0);
  const selected = sources.find(b => b.id === selectedId);
  // All frames go into one box, of the same kind as the one they come from.
  const template = used[0] ?? selected;
  const capacity = template?.maxFrameCount ?? DEFAULT_BOX_CAPACITY;
  const fits = (box: SourceBox) => used.every(b => haveSameFrameSize(b, box));

  const change = (boxId: string, by: number) =>
    setTaken(prev => ({ ...prev, [boxId]: (prev[boxId] ?? 0) + by }));

  // Taking back prefers the selected box, but never gets stuck on it.
  const returnTo = takenFrom(selected?.id) > 0 ? selected : used.at(-1);
  const canAdd =
    selected !== undefined &&
    fits(selected) &&
    takenFrom(selected.id) < selected.frameCount &&
    total < capacity;

  return {
    sources,
    selectedId,
    select: setSelectedId,
    takenFrom,
    total,
    template,
    capacity,
    fits,
    add: canAdd ? () => change(selected.id, 1) : undefined,
    remove: returnTo ? () => change(returnTo.id, -1) : undefined,
    framesMoved: used.map(b => ({ boxId: b.id, count: takenFrom(b.id) })),
    framesBefore: sources.reduce((sum, b) => sum + b.frameCount, 0),
  };
};

export type SplitFrames = ReturnType<typeof useSplitFrames>;
