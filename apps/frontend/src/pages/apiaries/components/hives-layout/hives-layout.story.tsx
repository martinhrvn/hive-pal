import { MemoryRouter } from 'react-router';
import { HiveMinimap } from '@/components/hive-minimap';
import { HivesLayout } from './hives-layout';

/** The editable layout and the dashboard minimap, fed by the same hives. */
export const LayoutAndMinimap = ({ apiaryId }: { apiaryId: string }) => (
  <MemoryRouter>
    <div className="w-[1000px] space-y-6 p-4">
      <HivesLayout apiaryId={apiaryId} />
      <div data-test="minimap">
        <HiveMinimap apiaryId={apiaryId} />
      </div>
    </div>
  </MemoryRouter>
);
