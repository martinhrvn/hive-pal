/** What a movement needs for working out her stays; dates as in the API. */
type StayMovement = {
  id: string;
  fromHiveId: string | null;
  fromHiveName: string | null;
  fromApiaryId: string | null;
  fromApiaryName: string | null;
  fromApiaryHidden: boolean;
  toHiveId: string | null;
  toHiveName: string | null;
  toApiaryId: string | null;
  toApiaryName: string | null;
  toApiaryHidden: boolean;
  movedAt: string;
};

export type QueenPlace = {
  /** Null outside a hive, and once the hive is deleted; then the name stays. */
  hiveId: string | null;
  hiveName: string | null;
  apiaryId: string | null;
  apiaryName: string | null;
  /** The user can't access the apiary, so its name is left out. */
  apiaryHidden: boolean;
};

export type QueenStay<M extends StayMovement = StayMovement> = QueenPlace & {
  id: string;
  /** Null when it was never recorded. */
  from: string | null;
  /** Null for her latest stay, or when it was never recorded. */
  to: string | null;
  /** Her latest stay: where she is, or was when she died or was replaced. */
  isLatest: boolean;
  /** The move that brought her here, if it was recorded. */
  arrival: M | null;
};

const fromPlace = (m: StayMovement): QueenPlace => ({
  hiveId: m.fromHiveId,
  hiveName: m.fromHiveName,
  apiaryId: m.fromApiaryId,
  apiaryName: m.fromApiaryName,
  apiaryHidden: m.fromApiaryHidden,
});

const toPlace = (m: StayMovement): QueenPlace => ({
  hiveId: m.toHiveId,
  hiveName: m.toHiveName,
  apiaryId: m.toApiaryId,
  apiaryName: m.toApiaryName,
  apiaryHidden: m.toApiaryHidden,
});

type HiveRef = Pick<QueenPlace, 'hiveId' | 'hiveName'>;

/** Deleted hives have no id left, and are told apart by name. */
export const isSameQueenPlace = (a: HiveRef, b: HiveRef) =>
  a.hiveId || b.hiveId ? a.hiveId === b.hiveId : a.hiveName === b.hiveName;

/** Not in any hive, as opposed to in one that is deleted by now. */
export const isOutsideHive = (place: HiveRef) =>
  !place.hiveId && !place.hiveName;

/** Oldest first; ties keep the order given, which is newest first in the API. */
const oldestFirst = <M extends StayMovement>(movements: readonly M[]) =>
  [...movements]
    .reverse()
    .sort((a, b) => Date.parse(a.movedAt) - Date.parse(b.movedAt));

/**
 * Turns her movements (newest first, as the API returns them) into where she
 * lived and from when to when, newest first. A stay she left without a recorded
 * arrival is included with an unknown start.
 */
export const queenStays = <M extends StayMovement>(
  movements: readonly M[],
): QueenStay<M>[] => {
  const stays: QueenStay<M>[] = [];
  for (const movement of oldestFirst(movements)) {
    const left = fromPlace(movement);
    const previous = stays.at(-1);
    if (previous && isSameQueenPlace(previous, left)) {
      previous.to = movement.movedAt;
    } else if (!isOutsideHive(left)) {
      stays.push({
        ...left,
        id: `before-${movement.id}`,
        from: null,
        to: movement.movedAt,
        isLatest: false,
        arrival: null,
      });
    }
    stays.push({
      ...toPlace(movement),
      id: movement.id,
      from: movement.movedAt,
      to: null,
      isLatest: false,
      arrival: movement,
    });
  }
  const latest = stays.at(-1);
  if (latest) latest.isLatest = true;
  return stays.reverse();
};

/**
 * What the API would refuse about a move to `place` on `movedAt`: she is
 * already there by then, or moves there next anyway. `movementId` is the move
 * being edited, if any.
 */
export const findMoveConflict = (
  movements: readonly StayMovement[],
  move: { place: HiveRef; movedAt: Date; movementId?: string },
):
  | { kind: 'already-there' }
  | { kind: 'moves-there-next'; on: string }
  | null => {
  if (movements.length === 0) return null;
  const at = move.movedAt.getTime();
  const all = oldestFirst(movements);
  const others = all.filter(m => m.id !== move.movementId);
  const earlier = others.filter(m => Date.parse(m.movedAt) <= at);
  const previous = earlier.at(-1);
  const next = others.at(earlier.length);

  let before: HiveRef = { hiveId: null, hiveName: null };
  if (previous) before = toPlace(previous);
  else if (all[0].id === move.movementId) before = fromPlace(all[0]);

  if (isSameQueenPlace(before, move.place)) return { kind: 'already-there' };
  if (next && isSameQueenPlace(toPlace(next), move.place)) {
    return { kind: 'moves-there-next', on: next.movedAt };
  }
  return null;
};
