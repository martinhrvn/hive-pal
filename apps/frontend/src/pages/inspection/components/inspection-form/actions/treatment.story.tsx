import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { TreatmentForm, type TreatmentActionType } from './treatment';

/** The treatment form, with whatever it saved printed as JSON. */
export const TreatmentFormStory = ({
  action,
  date,
}: {
  action?: TreatmentActionType;
  /** ISO start of the treatment. */
  date?: string;
}) => {
  const [saved, setSaved] = useState<TreatmentActionType | null>(null);
  return (
    <MemoryRouter>
      <TreatmentForm
        action={action}
        date={date ? new Date(date) : undefined}
        onSave={setSaved}
        onRemove={() => {}}
      />
      {saved && <pre data-test="saved">{JSON.stringify(saved)}</pre>}
    </MemoryRouter>
  );
};
