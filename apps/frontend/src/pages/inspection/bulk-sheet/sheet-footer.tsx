import { useTranslation } from 'react-i18next';
import { Eraser, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SheetFooterProps {
  pendingCount: number;
  totalCount: number;
  canClear: boolean;
  isSaving: boolean;
  onClear: () => void;
  onSave: () => void;
}

/** Sticky bar under the sheet: progress, clear and save. */
export const SheetFooter = ({
  pendingCount,
  totalCount,
  canClear,
  isSaving,
  onClear,
  onSave,
}: SheetFooterProps) => {
  const { t } = useTranslation('inspection');

  let saveLabel = t('bulk.save', { count: pendingCount });
  if (isSaving) saveLabel = t('bulk.saving');
  else if (pendingCount === 0) saveLabel = t('bulk.saveNone');

  return (
    <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="w-full text-xs text-muted-foreground sm:w-auto">
        {t('bulk.summary', { count: pendingCount, total: totalCount })}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          disabled={!canClear || isSaving}
        >
          <Eraser className="size-4" />
          {t('bulk.clear')}
        </Button>
        <Button onClick={onSave} disabled={pendingCount === 0 || isSaving}>
          <Save className="size-4" />
          {saveLabel}
        </Button>
      </div>
    </div>
  );
};
