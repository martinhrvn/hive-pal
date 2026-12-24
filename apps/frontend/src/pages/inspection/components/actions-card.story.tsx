import type { ActionResponse } from 'shared-schemas';
import { ActionsCard } from './actions-card';

export const ActionsCardStory = ({
  actions,
}: {
  actions: ActionResponse[];
}) => <ActionsCard actions={actions} />;
