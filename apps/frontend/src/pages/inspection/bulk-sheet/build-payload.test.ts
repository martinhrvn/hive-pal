import { describe, expect, it } from 'vitest';
import { buildSheetInspectionPayload, isRowFilled } from './build-payload';
import { columnsForMode, defaultVisibleColumns } from './columns';

const header = {
  date: new Date('2026-05-10T14:30:00.000Z'),
  isAllDay: false,
  temperature: 21,
  weatherConditions: 'sunny',
};

describe('isRowFilled', () => {
  it('treats missing, empty and cleared rows as empty', () => {
    expect(isRowFilled(undefined)).toBe(false);
    expect(isRowFilled({ observations: {} })).toBe(false);
    expect(
      isRowFilled({
        observations: { strength: null, queenSeen: null },
        notes: '  ',
      }),
    ).toBe(false);
  });

  it('counts false and zero as recorded values', () => {
    expect(isRowFilled({ observations: { queenSeen: false } })).toBe(true);
    expect(isRowFilled({ observations: { queenCells: 0 } })).toBe(true);
    expect(isRowFilled({ observations: {}, notes: 'calm' })).toBe(true);
  });
});

describe('buildSheetInspectionPayload', () => {
  it('applies the shared header to the row', () => {
    const payload = buildSheetInspectionPayload({
      hiveId: 'hive-1',
      row: { observations: { strength: 7, queenSeen: true }, notes: ' ok ' },
      header,
      mode: 'subjective',
    });

    expect(payload).toEqual({
      hiveId: 'hive-1',
      date: '2026-05-10T14:30:00.000Z',
      isAllDay: false,
      temperature: 21,
      weatherConditions: 'sunny',
      notes: 'ok',
      observations: { strength: 7, queenSeen: true },
      actions: [],
    });
  });

  it('drops cleared values and fields the mode does not record', () => {
    const payload = buildSheetInspectionPayload({
      hiveId: 'hive-1',
      row: {
        observations: { strength: null, honeyStores: 6, eggsFrames: 3 },
      },
      header,
      mode: 'subjective',
    });

    expect(payload.observations).toEqual({ honeyStores: 6 });
    expect(payload.notes).toBeNull();
  });

  it('adds the brood frame total in data-driven mode', () => {
    const payload = buildSheetInspectionPayload({
      hiveId: 'hive-1',
      row: { observations: { eggsFrames: 3, honeyStores: 6 } },
      header,
      mode: 'data_driven',
      totalFrames: 10,
    });

    expect(payload.observations).toEqual({ eggsFrames: 3, totalFrames: 10 });
  });
});

describe('columns', () => {
  it('offers ratings in subjective mode and frame counts in data-driven mode', () => {
    const subjective = columnsForMode('subjective').map(c => c.key);
    const dataDriven = columnsForMode('data_driven').map(c => c.key);

    expect(subjective).toContain('honeyStores');
    expect(subjective).not.toContain('eggsFrames');
    expect(dataDriven).toContain('eggsFrames');
    expect(dataDriven).not.toContain('honeyStores');
    expect(defaultVisibleColumns('data_driven')).toContain('notes');
  });
});
