import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import {
  ActionType,
  InspectionStatus,
  type ActionResponse,
  type InspectionResponse,
  type QuickCheckResponse,
} from 'shared-schemas';
import { TimelineEventList } from './timeline-event-list';

/**
 * Story harness for the timeline's inspection rows. It records which
 * inspection a row click would open, so component tests can tell expanding the
 * details apart from navigating away.
 */

const HIVE_ID = '11111111-1111-4111-8111-111111111111';

const detailedInspection: InspectionResponse = {
  id: '22222222-2222-4222-8222-222222222222',
  hiveId: HIVE_ID,
  date: '2026-05-01T10:00:00.000Z',
  status: InspectionStatus.COMPLETED,
  temperature: 21,
  weatherConditions: 'partly-cloudy',
  notes:
    'Colony is building up fast and has drawn out the whole second box.\nAdd a super next week before the flow starts.',
  observations: {
    strength: 8,
    cappedBrood: 7,
    honeyStores: 5,
    queenSeen: true,
    queenCells: 2,
    swarmCells: true,
    cappedBroodFrames: 6,
    honeyFrames: 3,
    broodPattern: 'solid',
    additionalObservations: ['calm'],
    reminderObservations: ['needs_super'],
  },
  score: {
    overallScore: 7.5,
    populationScore: 8,
    storesScore: 5,
    queenScore: 9,
    warnings: [],
    confidence: 1,
  },
  actions: [],
};

const bareInspection: InspectionResponse = {
  id: '33333333-3333-4333-8333-333333333333',
  hiveId: HIVE_ID,
  date: '2026-04-20T10:00:00.000Z',
  status: InspectionStatus.COMPLETED,
  actions: [],
};

const quickCheck: QuickCheckResponse = {
  id: '44444444-4444-4444-8444-444444444444',
  hiveId: HIVE_ID,
  apiaryId: '55555555-5555-4555-8555-555555555555',
  date: '2026-05-02T10:00:00.000Z',
  note: null,
  tags: ['varroa_present', 'low_stores'],
  photos: [],
  createdAt: '2026-05-02T10:00:00.000Z',
  updatedAt: '2026-05-02T10:00:00.000Z',
};

const splitAction = (
  role: 'SOURCE' | 'NEW',
  queenDisposition: 'STAYED_WITH_SOURCE' | 'MOVED_TO_NEW',
): ActionResponse => ({
  id: `split-${role}`,
  hiveId: HIVE_ID,
  inspectionId: null,
  harvestId: null,
  type: ActionType.SPLIT,
  date: '2026-05-03T10:00:00.000Z',
  details: {
    type: ActionType.SPLIT,
    role,
    framesMoved: 3,
    queenDisposition,
    queenSource: 'QUEEN_CELL',
  },
});

interface HarnessProps {
  actions?: ActionResponse[];
  inspections?: InspectionResponse[];
  quickChecks?: QuickCheckResponse[];
}

const Harness = ({
  actions = [],
  inspections = [],
  quickChecks = [],
}: HarnessProps) => {
  const [opened, setOpened] = useState('');

  return (
    <MemoryRouter>
      <div className="max-w-xl p-4">
        <pre data-test="opened-inspection">{opened}</pre>
        <TimelineEventList
          inspections={inspections}
          actions={actions}
          quickChecks={quickChecks}
          handlers={{
            onInspectionClick: ins => setOpened(ins.id),
            onEditAction: action => setOpened(`edit ${action.id}`),
            onDeleteAction: action => setOpened(`delete ${action.id}`),
          }}
        />
      </div>
    </MemoryRouter>
  );
};

/** A completed inspection with notes, weather, scores and observations. */
export const InspectionWithDetails = () => (
  <Harness inspections={[detailedInspection]} />
);

/** Nothing recorded beyond the date: there is nothing to expand. */
export const InspectionWithoutDetails = () => (
  <Harness inspections={[bareInspection]} />
);

/** A quick check tagged with one observation and one reminder. */
export const QuickCheckWithTags = () => <Harness quickChecks={[quickCheck]} />;

/** One side of a split where the old queen stayed or moved. */
export const Split = ({
  role,
  queenDisposition,
}: {
  role: 'SOURCE' | 'NEW';
  queenDisposition: 'STAYED_WITH_SOURCE' | 'MOVED_TO_NEW';
}) => <Harness actions={[splitAction(role, queenDisposition)]} />;

/** An overdue inspection among older entries, two of them on one day. */
export const OverdueAndHistory = () => (
  <Harness
    inspections={[
      detailedInspection,
      {
        ...bareInspection,
        date: '2026-05-10T10:00:00.000Z',
        status: InspectionStatus.OVERDUE,
      },
    ]}
    quickChecks={[{ ...quickCheck, date: '2026-05-01T12:00:00.000Z' }]}
  />
);
