import { describe, expect, it } from 'vitest';
import { InspectionStatus, type InspectionResponse } from 'shared-schemas';
import { nextInspection, pendingInspections } from './inspection-order';

const inspection = (
  id: string,
  date: string,
  status: InspectionStatus,
  hiveId = 'hive-1',
): InspectionResponse => ({ id, hiveId, date, status, actions: [] });

const ids = (inspections: InspectionResponse[]) => inspections.map(i => i.id);

describe('pendingInspections', () => {
  it('lists scheduled and overdue inspections, soonest first', () => {
    const pending = pendingInspections([
      inspection('later', '2026-06-20', InspectionStatus.SCHEDULED),
      inspection('missed', '2026-06-01', InspectionStatus.OVERDUE),
      inspection('done', '2026-05-20', InspectionStatus.COMPLETED),
      inspection('dropped', '2026-06-10', InspectionStatus.CANCELLED),
    ]);
    expect(ids(pending)).toEqual(['missed', 'later']);
  });

  it('drops a missed inspection once the same hive was inspected since', () => {
    const inspections = [
      inspection('missed', '2026-06-01', InspectionStatus.OVERDUE),
      inspection('other', '2026-06-01', InspectionStatus.OVERDUE, 'hive-2'),
      inspection('done', '2026-06-05', InspectionStatus.COMPLETED),
    ];
    expect(ids(pendingInspections(inspections))).toEqual(['other']);
    expect(nextInspection([inspections[0], inspections[2]])).toBeUndefined();
  });
});
