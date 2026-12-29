/**
 * The rules for a queen's movements as an ordered history. Pure functions: the
 * service loads the moves, changes them here and stores the difference.
 *
 * Each move's `from` repeats the `to` of the move before it. The exception is
 * a gap: a `from` that was recorded without the move that led there. Gaps are
 * kept, since they are all that is known about that stay.
 */

/** Where a queen was. All null: not in a hive. */
export type Place = {
  /** Null once the hive is deleted; the name stays. */
  hiveId: string | null;
  hiveName: string | null;
  apiaryId: string | null;
  apiaryName: string | null;
};

export type Move = {
  id: string;
  from: Place;
  to: Place;
  movedAt: Date;
  createdAt: Date;
  splitId: string | null;
  combineId: string | null;
};

export const NO_HIVE: Place = {
  hiveId: null,
  hiveName: null,
  apiaryId: null,
  apiaryName: null,
};

export const INITIAL_INSTALLATION = 'Initial installation';

/** One millisecond is enough to order moves. */
export const justAfter = (date: Date) => new Date(date.getTime() + 1);

/**
 * The move that is missing when her moves do not lead to the hive she is in:
 * her first one is known from her installation date, a later one follows her
 * latest known move.
 */
export const missingMove = (
  queen: { hiveId: string | null; installedAt: Date | null },
  last: { toHiveId: string | null; movedAt: Date } | undefined,
  currentHiveSince?: Date,
): { movedAt: Date; reason: string } | null => {
  if (last) {
    if (last.toHiveId === queen.hiveId) return null;
    const next = justAfter(last.movedAt);
    return {
      movedAt:
        queen.installedAt && queen.installedAt > next
          ? queen.installedAt
          : next,
      reason: 'Current hive (move was not recorded)',
    };
  }
  const since = queen.installedAt ?? currentHiveSince;
  return queen.hiveId && since
    ? { movedAt: since, reason: INITIAL_INSTALLATION }
    : null;
};

/** Stands for her missing move until a change to her history stores it. */
export const missingMoveId = (queenId: string) => `missing-${queenId}`;

/** Made by a split or combine, and so not to be changed on its own. */
export const isLinked = (move: Pick<Move, 'splitId' | 'combineId'>) =>
  move.splitId !== null || move.combineId !== null;

export const isSamePlace = (a: Place, b: Place) =>
  a.hiveId || b.hiveId ? a.hiveId === b.hiveId : a.hiveName === b.hiveName;

const goesNowhere = (move: Move) => isSamePlace(move.from, move.to);

/** Oldest first; moves dated the same stay in the order they were recorded. */
export const sortMoves = <T extends Pick<Move, 'movedAt' | 'createdAt'>>(
  moves: readonly T[],
): T[] =>
  [...moves].sort(
    (a, b) =>
      a.movedAt.getTime() - b.movedAt.getTime() ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );

/** Puts a move in its place by date and relinks its neighbours. */
export const insertMove = (moves: readonly Move[], move: Move): Move[] => {
  const result = sortMoves([...moves, move]);
  const index = result.findIndex(({ id }) => id === move.id);
  const previous = index > 0 ? result[index - 1] : undefined;
  const before = previous ? previous.to : move.from;
  result[index] = { ...move, from: before };

  const next = result.at(index + 1);
  if (next && isSamePlace(next.from, before)) {
    result[index + 1] = { ...next, from: move.to };
  }
  return result;
};

/** Takes a move out and relinks the next one to where she was before. */
export const extractMove = (moves: readonly Move[], id: string): Move[] => {
  const index = moves.findIndex((move) => move.id === id);
  if (index < 0) return [...moves];
  const move = moves[index];
  const before = index > 0 ? moves[index - 1].to : move.from;
  const result = moves.filter((other) => other.id !== id);
  const next = result.at(index);
  if (next && isSamePlace(next.from, move.to)) {
    result[index] = { ...next, from: before };
  }
  return result;
};

/**
 * Deletes a move. When she then "moves" back to where she already is (B taken
 * out of A → B → A), that return is dropped too, unless a split or combine
 * made it.
 */
export const deleteMove = (moves: readonly Move[], id: string): Move[] => {
  const index = moves.findIndex((move) => move.id === id);
  const result = extractMove(moves, id);
  const next = index < 0 ? undefined : result.at(index);
  return next && goesNowhere(next) && !isLinked(next)
    ? extractMove(result, next.id)
    : result;
};

/** Whether a change left a move into the hive she was already in. */
export const addsMoveToSamePlace = (
  before: readonly Move[],
  after: readonly Move[],
) => {
  const known = new Set(before.filter(goesNowhere).map((move) => move.id));
  return after.some((move) => goesNowhere(move) && !known.has(move.id));
};
