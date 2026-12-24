import { MemoryRouter } from 'react-router';
import { useApiaryStore } from '@/hooks/use-apiary';
import { HarvestWizard } from './harvest-wizard';

export const HarvestWizardStory = () => {
  useApiaryStore.setState({ activeApiaryId: 'apiary-1' });
  return (
    <MemoryRouter>
      <HarvestWizard />
    </MemoryRouter>
  );
};
