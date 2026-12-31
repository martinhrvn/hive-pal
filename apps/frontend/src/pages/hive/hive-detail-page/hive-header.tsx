import { ClipboardPlus, Map } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { HiveDetailResponse } from 'shared-schemas';
import {
  EditorialCard,
  EditorialCardBody,
  EditorialCardHeader,
  EditorialCardOverline,
  EditorialCardTitle,
} from '@/components/common/editorial-card';
import { FeaturePhoto } from '@/components/common/feature-photo';
import { HiveMinimap } from '@/components/hive-minimap';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useDateFormat } from '@/hooks/use-date-format';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { cn } from '@/lib/utils';
import { useImageDisplayStore } from '@/stores/image-display-store';
import { buildBoxGradient } from '@/utils/box-gradient';
import { FeedingFact } from './feeding-fact';
import { HiveFactGrid } from './hive-fact';
import { HiveHeaderStats } from './hive-header-stats';
import { HiveStatusButton } from './hive-status-button';
import { ColonyFact } from './colony-fact';
import { InspectionFact } from './inspection-fact';
import { QueenFact } from './queen-information';
import { HiveProvenance } from './split/hive-provenance';
import { TreatmentSummary } from './treatment-summary';

const SIDE_PHOTO_CLASS =
  'h-32 w-full shrink-0 @sm/editorial:h-40 @md/editorial:h-auto @md/editorial:min-h-28 @md/editorial:w-[200px] @lg/editorial:w-[240px]';
const TOP_PHOTO_CLASS = 'h-32 w-full @sm/editorial:h-40 @md/editorial:h-44';

const ApiaryLayoutButton = ({
  apiaryId,
  hiveId,
}: {
  apiaryId: string;
  hiveId: string;
}) => {
  const { t } = useTranslation('hive');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative size-8 text-muted-foreground after:absolute after:-inset-1.5 hover:text-foreground"
          aria-label={t('detail.showApiaryLayout')}
          title={t('detail.showApiaryLayout')}
        >
          <Map className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-auto max-w-[min(90vw,520px)] p-0"
      >
        <HiveMinimap
          apiaryId={apiaryId}
          highlightedHiveId={hiveId}
          className="border-0 shadow-none"
        />
      </PopoverContent>
    </Popover>
  );
};

type HiveHeaderProps = {
  hive: HiveDetailResponse;
  onHiveUpdated: () => void;
};

/** The hive's name, status, key figures and the page's primary action. */
export const HiveHeader = ({ hive, onHiveUpdated }: HiveHeaderProps) => {
  const { t } = useTranslation(['hive', 'inspection']);
  const { formatDate } = useDateFormat();
  const { canEdit } = useApiaryPermission(hive.apiaryId);
  const imageMode = useImageDisplayStore(state => state.mode);
  const isSide = imageMode === 'side';
  // Without a photo or painted boxes there is nothing to show but a grey block.
  const hasImage =
    !!hive.featurePhotoUrl || (hive.boxes ?? []).some(box => box.color);

  return (
    <EditorialCard>
      <div className={cn(isSide && '@md/editorial:flex')}>
        {imageMode !== 'hidden' && hasImage && (
          <FeaturePhoto
            src={hive.featurePhotoUrl}
            alt={t('hive:detail.featurePhotoAlt', { name: hive.name })}
            fallback={buildBoxGradient(hive.boxes)}
            className={isSide ? SIDE_PHOTO_CLASS : TOP_PHOTO_CLASS}
            overlayClassName={cn(
              isSide &&
                '@md/editorial:bg-gradient-to-r @md/editorial:from-transparent @md/editorial:to-card/15',
            )}
            tint
          />
        )}

        <EditorialCardBody>
          <EditorialCardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <EditorialCardOverline>
                  {hive.installationDate
                    ? t('hive:detail.established', {
                        date: formatDate(hive.installationDate),
                      })
                    : t('hive:detail.activeHive')}
                </EditorialCardOverline>
                <EditorialCardTitle>{hive.name}</EditorialCardTitle>
              </div>
              <div className="flex w-full items-center gap-2 @xl/editorial:w-auto">
                {canEdit && (
                  <Button
                    asChild
                    className="h-11 flex-1 @xl/editorial:order-last @xl/editorial:h-9 @xl/editorial:flex-none"
                  >
                    <Link to={`/hives/${hive.id}/inspections/create`}>
                      <ClipboardPlus />
                      {t('inspection:actions.addInspection')}
                    </Link>
                  </Button>
                )}
                <HiveStatusButton
                  hiveId={hive.id}
                  status={hive.status}
                  apiaryId={hive.apiaryId}
                />
                {hive.apiaryId && (
                  <ApiaryLayoutButton
                    apiaryId={hive.apiaryId}
                    hiveId={hive.id}
                  />
                )}
              </div>
            </div>
            {hive.notes && (
              <p className="mt-2 max-w-prose text-sm leading-relaxed text-foreground/80">
                {hive.notes}
              </p>
            )}
            <HiveProvenance hive={hive} />
          </EditorialCardHeader>
        </EditorialCardBody>
      </div>

      <HiveFactGrid>
        <ColonyFact hive={hive} />
        <InspectionFact hive={hive} />
        <QueenFact
          hiveId={hive.id}
          activeQueen={hive.activeQueen}
          onQueenUpdated={onHiveUpdated}
        />
        <FeedingFact hive={hive} />
      </HiveFactGrid>

      {hive.inspectionType === 'data_driven' && (
        <HiveHeaderStats hiveId={hive.id} />
      )}
      <TreatmentSummary hiveId={hive.id} />
    </EditorialCard>
  );
};

/** Same shape as `HiveHeader`, so little moves when the hive arrives. */
export const HiveHeaderSkeleton = () => {
  const { t } = useTranslation('common');

  return (
    <EditorialCard aria-busy aria-label={t('status.loading')}>
      <EditorialCardBody>
        <EditorialCardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-9 w-48" />
            </div>
            <Skeleton className="h-11 w-full @xl/editorial:h-9 @xl/editorial:w-56" />
          </div>
        </EditorialCardHeader>
        <HiveFactGrid>
          {[1, 2, 3, 4].map(fact => (
            <div
              key={fact}
              className="space-y-2 bg-card px-4 py-3 first:col-span-2 @lg/editorial:px-6"
            >
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-3 w-28 max-w-full" />
            </div>
          ))}
        </HiveFactGrid>
      </EditorialCardBody>
    </EditorialCard>
  );
};
