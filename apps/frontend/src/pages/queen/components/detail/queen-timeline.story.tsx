import { MemoryRouter } from 'react-router';
import type { QueenDetail } from 'shared-schemas';
import { QueenTimeline } from './queen-timeline';

export const Timeline = ({
  queen,
  canEdit = true,
}: {
  queen: QueenDetail;
  canEdit?: boolean;
}) => (
  <MemoryRouter>
    <div className="max-w-2xl p-4">
      <QueenTimeline
        queen={queen}
        onTransfer={canEdit ? () => {} : undefined}
      />
    </div>
  </MemoryRouter>
);
