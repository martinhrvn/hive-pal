import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { EditIcon, TrashIcon } from 'lucide-react';

/**
 * Reusable view renderer for action display with edit/delete buttons
 *
 * Provides consistent layout for viewing action details with badges
 * and action buttons.
 */
interface ActionViewRendererProps {
  title: string;
  badges: React.ReactNode;
  notes?: string | null;
  onEdit: () => void;
  onRemove: () => void;
  [key: string]: unknown;
}

export function ActionViewRenderer({
  title,
  badges,
  notes,
  onEdit,
  onRemove,
  ...props
}: ActionViewRendererProps) {
  const { t } = useTranslation(['inspection', 'common']);
  return (
    <div className={'flex justify-between items-center w-full mt-5'} {...props}>
      <div className={'flex flex-col gap-2'}>
        <h3 className="font-medium">{title}</h3>
        <div className={'flex gap-5 text-sm'}>{badges}</div>
        {notes && (
          <div className="text-sm text-muted-foreground mt-1">
            <span>{t('inspection:form.actions.notesValue', { notes })}</span>
          </div>
        )}
      </div>
      <div>
        <Button
          type="button"
          variant={'ghost'}
          aria-label={t('common:actions.edit')}
          onClick={onEdit}
        >
          <EditIcon />
        </Button>
        <Button
          type="button"
          variant={'ghost'}
          aria-label={t('common:actions.delete')}
          onClick={onRemove}
        >
          <TrashIcon />
        </Button>
      </div>
    </div>
  );
}
