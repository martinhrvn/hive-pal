import { InspectionStatus, type InspectionResponse } from 'shared-schemas';

const timeOf = (inspection: InspectionResponse) =>
  new Date(inspection.date).getTime();

const byDate = (a: InspectionResponse, b: InspectionResponse) =>
  timeOf(a) - timeOf(b);

/** Completed inspections, oldest first. */
export const completedInspections = (inspections: InspectionResponse[]) =>
  inspections.filter(i => i.status === InspectionStatus.COMPLETED).sort(byDate);

/**
 * Planned inspections still to be done, soonest first; may be overdue. One
 * that was missed stops counting once its hive has been inspected since.
 */
export const pendingInspections = (inspections: InspectionResponse[]) => {
  const lastDone = new Map<string, number>();
  for (const inspection of completedInspections(inspections)) {
    lastDone.set(inspection.hiveId, timeOf(inspection));
  }
  return inspections
    .filter(
      i =>
        (i.status === InspectionStatus.SCHEDULED ||
          i.status === InspectionStatus.OVERDUE) &&
        timeOf(i) > (lastDone.get(i.hiveId) ?? -Infinity),
    )
    .sort(byDate);
};

/** The earliest inspection still to be done; may already be overdue. */
export const nextInspection = (inspections: InspectionResponse[]) =>
  pendingInspections(inspections).at(0);
