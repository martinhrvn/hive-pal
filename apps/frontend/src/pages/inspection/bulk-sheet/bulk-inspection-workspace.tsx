import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { HomeIcon, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useHivesWithBoxes } from '@/api/hooks/useHives';
import { useApiary } from '@/hooks/use-apiary';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { HivePicker } from '@/pages/actions/bulk/hive-picker';
import { BulkInspectionSheet } from './bulk-inspection-sheet';
import type { InspectionMode } from './columns';
import { SheetSkeleton } from './sheet-skeleton';
import { useSheetExcludedHives } from './use-sheet-storage';

/** Hive picker on the left, the sheet for the picked hives on the right. */
const WorkspaceLayout = ({
  aside,
  children,
}: {
  aside: ReactNode;
  children: ReactNode;
}) => (
  <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
    <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
      {aside}
    </aside>
    <div className="min-w-0">{children}</div>
  </div>
);

/**
 * The Bulk Add page's inspection tab: one sheet per apiary, since weather and
 * the inspection mode are per apiary.
 */
export const BulkInspectionWorkspace = () => {
  const { t } = useTranslation(['inspection', 'common']);
  const { apiaries, activeApiaryId, setActiveApiaryId } = useApiary();
  const { canEditApiary } = useApiaryPermission();

  // Picking an apiary here moves the app's selected apiary (the write target,
  // which leaves the all-apiaries view as it is), so a reload comes back to it.
  const editableApiaries = apiaries?.filter(a => canEditApiary(a.id)) ?? [];
  const apiary =
    editableApiaries.find(a => a.id === activeApiaryId) ?? editableApiaries[0];

  if (!apiaries) {
    return (
      <WorkspaceLayout aside={<Skeleton className="h-64 w-full" />}>
        <SheetSkeleton />
      </WorkspaceLayout>
    );
  }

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

  const apiaryPicker =
    editableApiaries.length > 1 ? (
      <section>
        <h2
          id="bulk-inspection-apiary"
          className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t('inspection:bulk.apiary')}
        </h2>
        <Select value={apiary.id} onValueChange={setActiveApiaryId}>
          <SelectTrigger
            className="w-full"
            aria-labelledby="bulk-inspection-apiary"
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
      </section>
    ) : null;

  return (
    <ApiarySheet
      key={apiary.id}
      apiaryId={apiary.id}
      mode={apiary.settings?.inspectionType ?? 'data_driven'}
      apiaryPicker={apiaryPicker}
    />
  );
};

interface ApiarySheetProps {
  apiaryId: string;
  mode: InspectionMode;
  apiaryPicker: ReactNode;
}

/** One apiary's hives: every hive starts picked; unpicked ones are remembered. */
const ApiarySheet = ({ apiaryId, mode, apiaryPicker }: ApiarySheetProps) => {
  const { t } = useTranslation(['inspection', 'common']);
  const { data: hives = [], isLoading } = useHivesWithBoxes({ apiaryId });
  const [excluded, setExcluded] = useSheetExcludedHives(apiaryId);

  const selected = useMemo(
    () => new Set(hives.filter(h => !excluded.has(h.id)).map(h => h.id)),
    [hives, excluded],
  );
  const pickedHives = useMemo(
    () => hives.filter(h => selected.has(h.id)),
    [hives, selected],
  );

  const handleSelectedChange = (next: Set<string>) => {
    setExcluded(new Set(hives.filter(h => !next.has(h.id)).map(h => h.id)));
  };

  const renderSheet = () => {
    if (!isLoading && hives.length === 0) {
      return (
        <EmptyState
          icon={<HomeIcon />}
          title={t('inspection:bulk.noHivesTitle')}
          description={t('inspection:bulk.noHives')}
        >
          <Button asChild>
            <Link to="/hives/create">{t('common:actions.newHive')}</Link>
          </Button>
        </EmptyState>
      );
    }
    return (
      <BulkInspectionSheet
        apiaryId={apiaryId}
        mode={mode}
        hives={pickedHives}
        isLoading={isLoading}
      />
    );
  };

  return (
    <WorkspaceLayout
      aside={
        <>
          {apiaryPicker}
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <HivePicker
              hives={hives}
              selected={selected}
              onSelectedChange={handleSelectedChange}
            />
          )}
        </>
      }
    >
      {renderSheet()}
    </WorkspaceLayout>
  );
};
