import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useApiary } from '@/hooks/use-apiary';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { BulkInspectionSheet } from './bulk-inspection-sheet';
import { SheetSkeleton } from './sheet-skeleton';

export const BulkInspectionPage = () => {
  const { t } = useTranslation(['inspection', 'common']);
  const { apiaries, activeApiaryId, setActiveApiaryId } = useApiary();
  const { canEditApiary } = useApiaryPermission();

  // One apiary per sheet: weather and the inspection mode are per apiary.
  // Picking one here moves the app's selected apiary (the write target, which
  // leaves the all-apiaries view as it is), so a reload comes back to it.
  const editableApiaries = apiaries?.filter(a => canEditApiary(a.id)) ?? [];
  const apiary =
    editableApiaries.find(a => a.id === activeApiaryId) ?? editableApiaries[0];

  const renderContent = () => {
    if (!apiaries) return <SheetSkeleton />;
    if (!apiary) {
      return (
        <EmptyState
          icon={<MapPin />}
          title={t('inspection:bulk.noApiaryTitle')}
          description={t('inspection:bulk.noApiary')}
        >
          <Button asChild>
            <Link to="/apiaries/create">
              {t('common:navigation.createApiary')}
            </Link>
          </Button>
        </EmptyState>
      );
    }
    return (
      <BulkInspectionSheet
        key={apiary.id}
        apiaryId={apiary.id}
        mode={apiary.settings?.inspectionType ?? 'data_driven'}
      />
    );
  };

  return (
    <div className="w-full min-w-0 px-4 py-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t('inspection:bulk.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('inspection:bulk.subtitle')}
          </p>
        </div>
        {editableApiaries.length > 1 && apiary && (
          <Select value={apiary.id} onValueChange={setActiveApiaryId}>
            <SelectTrigger
              className="w-full sm:w-64"
              aria-label={t('inspection:bulk.apiary')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {editableApiaries.map(a => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </header>

      {renderContent()}
    </div>
  );
};
