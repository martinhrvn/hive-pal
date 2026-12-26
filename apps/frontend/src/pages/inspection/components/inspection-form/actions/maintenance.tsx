import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Pill } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useFormContext } from 'react-hook-form';
import type { MaintenanceComponent, MaintenanceStatus } from 'shared-schemas';
import {
  maintenanceComponentLabel,
  maintenanceStatusLabel,
} from '@/lib/action-meta';
import { InspectionFormData } from '../schema';
import { ActionViewRenderer } from './action-view-container';

export type MaintenanceActionType = {
  type: 'MAINTENANCE';
  component: string;
  status: string;
  notes?: string;
};

const COMPONENTS: MaintenanceComponent[] = ['BOX', 'BOTTOM_BOARD', 'COVER'];
const STATUSES: MaintenanceStatus[] = ['CLEANED', 'REPLACED'];

type MaintenanceActionProps = {
  action?: MaintenanceActionType;
  onSave: (action: MaintenanceActionType) => void;
  onRemove: (action: 'MAINTENANCE') => void;
};

export const MaintenanceForm: React.FC<MaintenanceActionProps> = ({
  action,
  onSave,
}) => {
  const { t } = useTranslation('inspection');
  const { getValues } = useFormContext<InspectionFormData>();
  const existingActions = getValues('actions') || [];
  const existing = existingActions.find(a => a.type === 'MAINTENANCE') as
    MaintenanceActionType | undefined;

  const initial = action || existing;

  const [component, setComponent] = useState<MaintenanceComponent | null>(
    (initial?.component as MaintenanceComponent) ?? null,
  );
  const [status, setStatus] = useState<MaintenanceStatus | null>(
    (initial?.status as MaintenanceStatus) ?? null,
  );
  const [notes, setNotes] = useState<string>(initial?.notes ?? '');

  return (
    <div className={'grid grid-cols-1 md:grid-cols-2 gap-4 mt-5'}>
      <h3 className="md:col-span-2 col-span-1 text-lg font-bold">
        {t('inspection:form.actions.maintenance_section.title')}
      </h3>

      <div className="lg:col-span-2 flex flex-col gap-4">
        <label>
          {t('inspection:form.actions.maintenance_section.component')}
        </label>
        <div className="flex flex-wrap gap-4">
          {COMPONENTS.map(id => (
            <Pill
              key={id}
              color={'blue'}
              active={component === id}
              onClick={e => {
                e.preventDefault();
                setComponent(component === id ? null : id);
              }}
            >
              {maintenanceComponentLabel(id, t)}
            </Pill>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2 flex flex-col gap-4">
        <label>{t('inspection:form.actions.maintenance_section.status')}</label>
        <div className="flex flex-wrap gap-4">
          {STATUSES.map(id => (
            <Pill
              key={id}
              color={'blue'}
              active={status === id}
              onClick={e => {
                e.preventDefault();
                setStatus(status === id ? null : id);
              }}
            >
              {maintenanceStatusLabel(id, t)}
            </Pill>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2 flex flex-col gap-4">
        <label htmlFor="maintenance-notes">
          {t('inspection:form.actions.maintenance_section.notesOptional')}
        </label>
        <Textarea
          id="maintenance-notes"
          placeholder={t(
            'inspection:form.actions.maintenance_section.notesPlaceholder',
          )}
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />
      </div>

      <div className="lg:col-span-2 flex justify-end">
        {component && status && (
          <Button
            type="button"
            onClick={e => {
              e.preventDefault();
              onSave({
                type: 'MAINTENANCE',
                component,
                status,
                notes: notes.trim() || undefined,
              });
            }}
          >
            {t('inspection:form.actions.save')}
          </Button>
        )}
      </div>
    </div>
  );
};

export const MaintenanceView: React.FC<MaintenanceActionProps> = ({
  action,
  onSave,
  onRemove,
}) => {
  const { t } = useTranslation('inspection');
  const [isEditing, setIsEditing] = useState(false);

  if (!action) return null;

  const handleSave = (updatedAction: MaintenanceActionType) => {
    onSave(updatedAction);
    setIsEditing(false);
  };

  return isEditing ? (
    <MaintenanceForm action={action} onSave={handleSave} onRemove={onRemove} />
  ) : (
    <ActionViewRenderer
      title={t('inspection:form.actions.maintenance_section.title')}
      badges={
        <>
          <Badge>{maintenanceComponentLabel(action.component, t)}</Badge>
          <Badge variant="outline">
            {maintenanceStatusLabel(action.status, t)}
          </Badge>
        </>
      }
      notes={action.notes}
      onEdit={() => setIsEditing(true)}
      onRemove={() => onRemove('MAINTENANCE')}
    />
  );
};
