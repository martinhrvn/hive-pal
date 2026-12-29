import { useEffect, useRef, useState } from 'react';
import {
  Box,
  BoxTypeEnum,
  BoxVariantEnum,
  FrameSize,
  findFrameSizeForVariant,
  getEquivalentVariant,
  getHiveSystem,
  isVariantCompatible,
} from 'shared-schemas';

const BROOD_COLOR = '#3b82f6';
const HONEY_COLOR = '#f59e0b';

/** Boxes are numbered from the bottom, in list order. */
const renumber = (boxes: Box[]): Box[] =>
  boxes.map((box, position) => ({ ...box, position }));

const byPosition = (boxes: Box[]): Box[] =>
  [...boxes].sort((a, b) => a.position - b.position);

/**
 * A new box for the top of the stack: a brood box when it is the first one,
 * otherwise a honey super built like the hive's bottom box, so it fits.
 */
export const createBox = (
  position: number,
  frameSizes: FrameSize[],
  mainBox?: Box,
): Box => {
  const variant = mainBox?.variant ?? BoxVariantEnum.LANGSTROTH_DEEP;
  const capacity = mainBox?.maxFrameCount || 10;
  return {
    id: `temp-${crypto.randomUUID()}`,
    position,
    frameCount: capacity,
    maxFrameCount: capacity,
    partitionCount: 0,
    hasExcluder: false,
    winterized: false,
    type: position === 0 ? BoxTypeEnum.BROOD : BoxTypeEnum.HONEY,
    variant,
    frameSizeId:
      mainBox?.frameSizeId ??
      findFrameSizeForVariant(frameSizes, variant)?.id ??
      null,
    color: position === 0 ? BROOD_COLOR : HONEY_COLOR,
  };
};

/** Boxes that no longer fit the bottom box's hive system become the closest match. */
const fitToMainBox = (
  boxes: Box[],
  mainBox: Box,
  frameSizes: FrameSize[],
): Box[] => {
  const mainVariant = mainBox.variant;
  if (!mainVariant) return boxes;
  return boxes.map(box => {
    if (!box.variant || isVariantCompatible(mainVariant, box.variant)) {
      return box;
    }
    const variant = getEquivalentVariant(
      box.variant,
      getHiveSystem(mainVariant),
    );
    return {
      ...box,
      variant,
      frameSizeId:
        findFrameSizeForVariant(frameSizes, variant)?.id ?? box.frameSizeId,
    };
  });
};

const scrollToPanel = (panel: HTMLElement | null) => {
  const reducedMotion = globalThis.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  panel?.scrollIntoView({
    block: 'nearest',
    behavior: reducedMotion ? 'auto' : 'smooth',
  });
};

interface BoxLayoutOptions {
  /** Starts with the bottom box selected. */
  selectMainBox?: boolean;
  /** Starts with this box selected and its settings in view. */
  openBoxId?: string;
}

/**
 * An editable stack of boxes with one of them selected. Used wherever boxes
 * are edited: the hive's Boxes tab, the hive form and inspections.
 */
export const useBoxLayout = (
  initialBoxes: Box[] | (() => Box[]),
  frameSizes: FrameSize[],
  { selectMainBox = false, openBoxId }: BoxLayoutOptions = {},
) => {
  const [boxes, setBoxes] = useState<Box[]>(() =>
    byPosition(
      typeof initialBoxes === 'function' ? initialBoxes() : initialBoxes,
    ),
  );
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(
    openBoxId ?? (selectMainBox ? (boxes[0]?.id ?? null) : null),
  );
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openBoxId) scrollToPanel(panelRef.current);
  }, [openBoxId]);

  const mainBox = boxes.find(b => b.position === 0);

  const addBox = () => {
    const box = createBox(boxes.length, frameSizes, mainBox);
    setBoxes([...boxes, box]);
    setSelectedBoxId(box.id ?? null);
  };

  const removeBox = (boxId: string) => {
    setBoxes(prev => renumber(prev.filter(b => b.id !== boxId)));
    setSelectedBoxId(current => (current === boxId ? null : current));
  };

  /** Moves a box one place up (1) or down (-1) the stack. */
  const moveBox = (boxId: string, by: 1 | -1) => {
    setBoxes(prev => {
      const from = prev.findIndex(b => b.id === boxId);
      const to = from + by;
      if (from < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[from], next[to]] = [next[to], next[from]];
      return renumber(next);
    });
  };

  const updateBox = (updated: Box) => {
    setBoxes(prev => {
      const next = prev.map(box => (box.id === updated.id ? updated : box));
      return updated.position === 0
        ? fitToMainBox(next, updated, frameSizes)
        : next;
    });
  };

  const winterizeAll = (winterized: boolean) =>
    setBoxes(prev => prev.map(box => ({ ...box, winterized })));

  /**
   * Selects a box and brings its settings into view: on small screens they
   * open below the stack, out of sight.
   */
  const selectBox = (boxId: string) => {
    setSelectedBoxId(boxId);
    // The panel may only appear with this selection, so wait for the render.
    requestAnimationFrame(() => scrollToPanel(panelRef.current));
  };

  return {
    boxes,
    setBoxes: (next: Box[]) => setBoxes(byPosition(next)),
    mainBox,
    selectedBox: boxes.find(b => b.id === selectedBoxId),
    selectBox,
    addBox,
    removeBox,
    moveBox,
    updateBox,
    winterizeAll,
    /** For the element that holds the selected box's settings. */
    panelRef,
  };
};

export type BoxLayout = ReturnType<typeof useBoxLayout>;
