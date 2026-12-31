import type { HiveDetailResponse } from 'shared-schemas';
import { useApiaryStore } from '@/hooks/use-apiary';
import { ColonyFact } from './colony-fact';

// Inspections and actions come from the API, which the spec mocks.
export const ColonyFactStory = ({
  hiveScore,
}: {
  hiveScore?: Partial<HiveDetailResponse['hiveScore']>;
}) => {
  // Inspections are only loaded once an apiary is selected.
  useApiaryStore.setState({ activeApiaryId: 'apiary-1' });
  return (
    <div className="@container/editorial w-[600px]">
      <ColonyFact hive={{ id: 'hive-1', hiveScore } as HiveDetailResponse} />
    </div>
  );
};
