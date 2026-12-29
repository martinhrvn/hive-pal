import {
  Move,
  NO_HIVE,
  Place,
  addsMoveToSamePlace,
  deleteMove,
  insertMove,
} from './movement-chain';

const place = (name: string | null): Place =>
  name
    ? { hiveId: name, hiveName: name, apiaryId: 'x', apiaryName: 'x' }
    : NO_HIVE;

const move = (
  day: number,
  from: string | null,
  to: string | null,
  extra: Partial<Move> = {},
): Move => ({
  id: `day${day}`,
  from: place(from),
  to: place(to),
  movedAt: new Date(Date.UTC(2026, 0, day)),
  createdAt: new Date(Date.UTC(2026, 0, day)),
  splitId: null,
  combineId: null,
  ...extra,
});

const path = (moves: Move[]) =>
  moves.map((m) => `${m.from.hiveId ?? '-'}>${m.to.hiveId ?? '-'}`).join(' ');

const history = [move(1, null, 'A'), move(10, 'A', 'B')];

describe('insertMove', () => {
  it('adds a latest move from where she was', () => {
    expect(path(insertMove(history, move(20, null, 'C')))).toBe('->A A>B B>C');
  });

  it('fits a past move between the others', () => {
    expect(path(insertMove(history, move(5, null, 'C')))).toBe('->A A>C C>B');
  });

  it('fits a move before the first one', () => {
    const early = move(1, null, 'C', { movedAt: new Date(Date.UTC(2025, 0)) });
    expect(path(insertMove([history[1]], early))).toBe('->C A>B');
    expect(path(insertMove(history, { ...early, id: 'early' }))).toBe(
      '->C C>A A>B',
    );
  });

  it('keeps moves of the same time in the order they were recorded', () => {
    const later = move(10, null, 'C', { id: 'later', createdAt: new Date() });
    expect(path(insertMove(history, later))).toBe('->A A>B B>C');
  });

  it('spots a move to the hive she is in, or is about to move to', () => {
    const same = insertMove(history, move(5, null, 'A'));
    const next = insertMove(history, move(5, null, 'B'));
    const other = insertMove(history, move(5, null, null));
    expect(addsMoveToSamePlace(history, same)).toBe(true);
    expect(addsMoveToSamePlace(history, next)).toBe(true);
    expect(addsMoveToSamePlace(history, other)).toBe(false);
  });
});

describe('deleteMove', () => {
  it('links the next move to the hive before', () => {
    const moves = [...history, move(20, 'B', 'C')];
    expect(path(deleteMove(moves, 'day10'))).toBe('->A A>C');
    expect(path(deleteMove(moves, 'day20'))).toBe('->A A>B');
  });

  it('drops the return from a hive she was never in', () => {
    const moves = [...history, move(20, 'B', 'A'), move(30, 'A', 'C')];
    expect(path(deleteMove(moves, 'day10'))).toBe('->A A>C');
  });

  it('keeps a return that a combine made', () => {
    const moves = [...history, move(20, 'B', 'A', { combineId: 'c' })];
    expect(path(deleteMove(moves, 'day10'))).toBe('->A A>A');
  });
});
