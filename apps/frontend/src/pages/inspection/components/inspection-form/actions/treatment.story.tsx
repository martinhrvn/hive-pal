import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { TreatmentForm, type TreatmentActionType } from './treatment';

/** The treatment form, with whatever it saved printed as JSON. */
export const TreatmentFormStory = ({
  action,
}: {
  action?: TreatmentActionType;
}) => {
  const [saved, setSaved] = useState<TreatmentActionType | null>(null);
  return (
    <MemoryRouter>
      <TreatmentForm action={action} onSave={setSaved} onRemove={() => {}} />
      {saved && <pre data-test="saved">{JSON.stringify(saved)}</pre>}
    </MemoryRouter>
  );
};
