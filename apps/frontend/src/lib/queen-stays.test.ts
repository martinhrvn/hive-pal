import { describe, expect, it } from 'vitest';
import {
  findMoveConflict,
  queenStays,
  type QueenMovement,
} from 'shared-schemas';

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();
const at = (n: number) => new Date(day(n));

/** A hive by its id, or `gone:<name>` for a deleted one. */
const place = (hive: string | null) => {
  const isGone = hive?.startsWith('gone:');
  return {
    hiveId: isGone ? null : hive,
    hiveName: isGone ? hive!.slice(5) : hive,
  };
};
const move = (n: number, from: string | null, to: string | null) =>
  ({
    id: `day${n}`,
    fromHiveId: place(from).hiveId,
    fromHiveName: place(from).hiveName,
    toHiveId: place(to).hiveId,
    toHiveName: place(to).hiveName,
    movedAt: day(n),
  }) as QueenMovement;

const summary = (movements: QueenMovement[]) =>
  queenStays(movements).map(stay => [stay.hiveName, stay.from, stay.to]);

describe('queenStays', () => {
  it('gives a queen who returned two stays in the same hive', () => {
    const stays = queenStays([
      move(20, 'B', 'A'),
      move(10, 'A', 'B'),
      move(1, null, 'A'),
    ]);
    expect(stays.map(s => [s.hiveName, s.from, s.to, s.isLatest])).toEqual([
      ['A', day(20), null, true],
      ['B', day(10), day(20), false],
      ['A', day(1), day(10), false],
    ]);
  });

  it('includes time outside a hive', () => {
    expect(summary([move(10, 'A', null), move(1, null, 'A')])).toEqual([
      [null, day(10), null],
      ['A', day(1), day(10)],
    ]);
  });

  it('shows a stay whose start was never recorded', () => {
    expect(summary([move(10, 'A', 'B')])).toEqual([
      ['B', day(10), null],
      ['A', null, day(10)],
    ]);
    // Left B at some point for C, nobody knows when
    expect(summary([move(20, 'C', 'D'), move(1, null, 'B')])).toEqual([
      ['D', day(20), null],
      ['C', null, day(20)],
      ['B', day(1), null],
    ]);
  });

  it('tells deleted hives apart by name', () => {
    expect(summary([move(10, 'gone:X', 'A'), move(1, null, 'gone:X')])).toEqual(
      [
        ['A', day(10), null],
        ['X', day(1), day(10)],
      ],
    );
  });

  it('keeps moves of the same time in the order of the API', () => {
    expect(summary([move(1, 'A', 'B'), move(1, null, 'A')])[0][0]).toBe('B');
  });
});

describe('findMoveConflict', () => {
  const history = [move(10, 'A', 'B'), move(1, null, 'A')];
  const find = (hive: string | null, n: number, movementId?: string) =>
    findMoveConflict(history, {
      place: place(hive),
      movedAt: at(n),
      movementId,
    });

  it('spots the hive she is in, and the one she moves to next', () => {
    expect(find('A', 5)).toEqual({ kind: 'already-there' });
    expect(find('B', 5)).toEqual({ kind: 'moves-there-next', on: day(10) });
    expect(find('C', 5)).toBeNull();
  });

  it('knows she was nowhere before the first move', () => {
    expect(find(null, 0)).toEqual({ kind: 'already-there' });
    expect(find(null, 5)).toBeNull();
  });

  it('leaves out the move being edited', () => {
    expect(find('B', 5, 'day10')).toBeNull();
    expect(find('A', 5, 'day10')).toEqual({ kind: 'already-there' });
  });
});
