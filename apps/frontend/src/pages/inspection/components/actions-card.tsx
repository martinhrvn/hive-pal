import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { InspectionSection } from './inspection-section';

import {
  ActionResponse,
  ActionType,
  BoxConfigurationActionDetails,
  FeedingActionDetails,
  FrameActionDetails,
  MaintenanceActionDetails,
  NoteActionDetails,
  StatusChangeActionDetails,
  SplitActionDetails,
  CombineActionDetails,
  TreatmentActionDetails,
  isAboveVarroaThreshold,
  VarroaControlActionDetails,
  VarroaCountActionDetails,
  varroaLoad,
} from 'shared-schemas';
import { useDateFormat } from '@/hooks/use-date-format';
import { useVarroaSettings } from '@/hooks/use-varroa-settings';
import {
  formatVarroaLoad,
  treatmentEfficacyLabel,
  varroaControlSummary,
  varroaMethodLabel,
} from '@/lib/varroa';
import { cn } from '@/lib/utils';
import {
  type ActionTone,
  actionChipClass,
  getActionMeta,
  maintenanceComponentLabel,
  maintenanceStatusLabel,
  toneChipClass,
} from '@/lib/action-meta';
import {
  getFeedingAmountLabel,
  getFeedTypeLabel,
} from '@/utils/feed-type-label';
import { hiveStatusLabelKey } from '@/utils/status-colors';

// ─── Chips ────────────────────────────────────────────────────────────────────

/** A detail value as a tinted chip in one of the shared action tones. */
const DetailChip = ({
  tone,
  children,
}: {
  tone: ActionTone;
  children: React.ReactNode;
}) => (
  <Badge
    variant="secondary"
    className={cn('font-normal tabular-nums', toneChipClass(tone))}
  >
    {children}
  </Badge>
);

// ─── Detail renderers ─────────────────────────────────────────────────────────

const formatSugar = (grams: number): string =>
  grams >= 1000
    ? `${Math.round(grams / 10) / 100} kg`
    : `${Math.round(grams)} g`;

const FeedingDetails = ({ details }: { details: FeedingActionDetails }) => {
  const { t } = useTranslation('inspection');
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <DetailChip tone="orange">
        {getFeedTypeLabel(details.feedType)}
      </DetailChip>
      <span className="font-medium tabular-nums">
        {getFeedingAmountLabel(details)}
      </span>
      {details.sugarG != null && (
        <span className="text-muted-foreground">
          ·{' '}
          {t('form.actions.feeding_section.sugarShort', {
            amount: formatSugar(details.sugarG),
          })}
        </span>
      )}
      {details.waterAddedMl != null && details.waterAddedMl > 0 && (
        <span className="text-muted-foreground">
          ·{' '}
          {t('form.actions.feeding_section.waterShort', {
            amount: details.waterAddedMl,
          })}
        </span>
      )}
      {details.sugarG == null && details.concentration && (
        <span className="text-muted-foreground">· {details.concentration}</span>
      )}
    </div>
  );
};

const TREATMENT_RECORD_FIELDS = [
  'batchNumber',
  'supplier',
  'prescriptionNumber',
  'prescribingVet',
] as const;

const TreatmentDetails = ({ details }: { details: TreatmentActionDetails }) => {
  const { t } = useTranslation('inspection');
  const { formatDate } = useDateFormat();
  const efficacy = treatmentEfficacyLabel(details, t);
  const until = details.endDate
    ? t('actionsCard.treatmentUntil', { date: formatDate(details.endDate) })
    : details.duration;
  const recorded = TREATMENT_RECORD_FIELDS.filter(field => details[field]);
  return (
    <div className="space-y-2">
      <div className="flex gap-2 flex-wrap items-center">
        <DetailChip tone="rose">{details.product}</DetailChip>
        {details.quantity != null && (
          <span className="font-medium tabular-nums">
            {details.quantity} {details.unit}
          </span>
        )}
        {until && <span className="text-muted-foreground">· {until}</span>}
        {efficacy && <DetailChip tone="success">{efficacy}</DetailChip>}
      </div>
      {recorded.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          {recorded.map(field => (
            <Fragment key={field}>
              <dt className="text-muted-foreground">
                {t(`form.actions.treatment_section.${field}`)}
              </dt>
              <dd className="min-w-0 break-words">{details[field]}</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </div>
  );
};

const FrameDetails = ({ details }: { details: FrameActionDetails }) => {
  const { t } = useTranslation('inspection');
  const q = details.quantity;
  return (
    <DetailChip tone="neutral">
      {t('actionsCard.frameQuantity', {
        count: Math.abs(q),
        value: q > 0 ? `+${q}` : q,
      })}
    </DetailChip>
  );
};

const KNOWN_BOX_TYPES = new Set(['BROOD', 'HONEY', 'FEEDER']);

const BoxConfigurationDetails = ({
  details,
}: {
  details: BoxConfigurationActionDetails;
}) => {
  const { t } = useTranslation('inspection');
  const changes: string[] = [];
  if (details.boxesAdded > 0)
    changes.push(t('actionsCard.boxesAdded', { count: details.boxesAdded }));
  if (details.boxesRemoved > 0)
    changes.push(
      t('actionsCard.boxesRemoved', { count: details.boxesRemoved }),
    );
  if (details.framesAdded > 0)
    changes.push(t('actionsCard.framesAdded', { count: details.framesAdded }));
  if (details.framesRemoved > 0)
    changes.push(
      t('actionsCard.framesRemoved', { count: details.framesRemoved }),
    );

  type BoxSummary = { type: string; frameCount: number };
  const boxes: BoxSummary[] = details.boxes ?? [];
  const grouped = boxes.reduce<
    Record<string, { count: number; frames: number[] }>
  >((acc, box) => {
    const key = box.type;
    if (!acc[key]) acc[key] = { count: 0, frames: [] };
    acc[key].count += 1;
    acc[key].frames.push(box.frameCount);
    return acc;
  }, {});

  return (
    <div className="space-y-2">
      {changes.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {changes.map(c => (
            <DetailChip key={c} tone="neutral">
              {c}
            </DetailChip>
          ))}
        </div>
      )}
      {boxes.length > 0 ? (
        <div className="space-y-0.5">
          <p className="font-overline text-muted-foreground">
            {t('actionsCard.result')}
          </p>
          {Object.entries(grouped).map(([type, { count, frames }]) => {
            const label = KNOWN_BOX_TYPES.has(type)
              ? t(`actionsCard.boxType.${type}`, { count })
              : type;
            const isFramed = type !== 'FEEDER';
            let frameSummary: string | null;
            if (!isFramed) {
              frameSummary = null;
            } else if (frames.every(f => f === frames[0])) {
              frameSummary = t('actionsCard.frameCount', { count: frames[0] });
            } else {
              frameSummary = t('actionsCard.frameList', {
                frames: frames.join(', '),
              });
            }
            return (
              <p key={type} className="text-sm">
                <span className="font-medium tabular-nums">{count}</span>{' '}
                {label}
                {frameSummary && (
                  <span className="text-muted-foreground">
                    {' '}
                    · {frameSummary}
                  </span>
                )}
              </p>
            );
          })}
        </div>
      ) : (
        changes.length === 0 && (
          <span className="text-sm italic text-muted-foreground">
            {t('actionsCard.noChanges')}
          </span>
        )
      )}
    </div>
  );
};

const VarroaCountDetails = ({
  details,
  hiveId,
}: {
  details: VarroaCountActionDetails;
  hiveId?: string | null;
}) => {
  const { t } = useTranslation('common');
  const settings = useVarroaSettings(hiveId);
  const load = varroaLoad(details);
  const high = isAboveVarroaThreshold(load, settings);
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <DetailChip tone="rose">
        {varroaMethodLabel(details.method, t)}
      </DetailChip>
      {load && (
        <span
          className={cn(
            'font-medium tabular-nums',
            high && 'text-destructive-foreground',
          )}
        >
          {formatVarroaLoad(load, t)}
        </span>
      )}
      <span className="text-muted-foreground">
        · {t('varroa.mitesCount', { count: details.mites })}
      </span>
    </div>
  );
};

const VarroaControlDetails = ({
  details,
}: {
  details: VarroaControlActionDetails;
}) => {
  const { t } = useTranslation('common');
  return (
    <DetailChip tone="rose">{varroaControlSummary(details, t)}</DetailChip>
  );
};

const MaintenanceDetails = ({
  details,
}: {
  details: MaintenanceActionDetails;
}) => {
  const { t } = useTranslation('inspection');
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <DetailChip tone="neutral">
        {maintenanceComponentLabel(details.component, t)}
      </DetailChip>
      <DetailChip tone="success">
        {maintenanceStatusLabel(details.status, t)}
      </DetailChip>
    </div>
  );
};

const NoteDetails = ({ details }: { details: NoteActionDetails }) => (
  <p className="text-sm text-foreground/80 italic">“{details.content}”</p>
);

const StatusChangeDetails = ({
  details,
}: {
  details: StatusChangeActionDetails;
}) => {
  const { t } = useTranslation('inspection');
  const statusLabel = (status: string) =>
    t(`hive:${hiveStatusLabelKey(status)}`, { defaultValue: status });
  return (
    <div className="flex gap-2 flex-wrap items-center">
      {details.fromStatus && (
        <>
          <DetailChip tone="neutral">
            {statusLabel(details.fromStatus)}
          </DetailChip>
          <span className="text-muted-foreground" aria-hidden>
            →
          </span>
        </>
      )}
      <DetailChip tone="info">{statusLabel(details.toStatus)}</DetailChip>
    </div>
  );
};

const KNOWN_QUEEN_DISPOSITIONS = new Set([
  'STAYED_WITH_SOURCE',
  'MOVED_TO_NEW',
  'NEW_IS_QUEENLESS',
]);

const SplitDetails = ({ details }: { details: SplitActionDetails }) => {
  const { t } = useTranslation('inspection');
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <DetailChip tone="teal">
        {t('actionsCard.splitFrames', {
          sign: details.role === 'NEW' ? '+' : '−',
          count: details.framesMoved,
        })}
      </DetailChip>
      <span className="text-muted-foreground">
        {KNOWN_QUEEN_DISPOSITIONS.has(details.queenDisposition)
          ? t(`actionsCard.queenDisposition.${details.queenDisposition}`)
          : details.queenDisposition}
      </span>
    </div>
  );
};

const CombineDetails = ({ details }: { details: CombineActionDetails }) => {
  const { t } = useTranslation('inspection');
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <span className="text-muted-foreground">
        {details.role === 'ABSORBED'
          ? t('actionsCard.combine.absorbed')
          : t('actionsCard.combine.survivor')}
      </span>
      {(details.boxesMoved ?? 0) > 0 && (
        <DetailChip tone="teal">
          {t('actionsCard.combine.boxesMoved', {
            count: details.boxesMoved,
          })}
        </DetailChip>
      )}
    </div>
  );
};

// ─── Single action row ────────────────────────────────────────────────────────

const ActionDetailsView = ({
  details,
  hiveId,
}: Pick<ActionResponse, 'details' | 'hiveId'>) => {
  switch (details.type) {
    case 'FEEDING':
      return <FeedingDetails details={details} />;
    case 'TREATMENT':
      return <TreatmentDetails details={details} />;
    case 'FRAME':
      return <FrameDetails details={details} />;
    case 'BOX_CONFIGURATION':
      return <BoxConfigurationDetails details={details} />;
    case 'MAINTENANCE':
      return <MaintenanceDetails details={details} />;
    case 'VARROA_COUNT':
      return <VarroaCountDetails details={details} hiveId={hiveId} />;
    case 'VARROA_CONTROL':
      return <VarroaControlDetails details={details} />;
    case 'NOTE':
      return <NoteDetails details={details} />;
    case 'STATUS_CHANGE':
      return <StatusChangeDetails details={details} />;
    case 'SPLIT':
      return <SplitDetails details={details} />;
    case 'COMBINE':
      return <CombineDetails details={details} />;
    default:
      return null;
  }
};

const KNOWN_ACTION_LABELS = new Set<string>(Object.values(ActionType));

const ActionItem = ({ action }: { action: ActionResponse }) => {
  const { t } = useTranslation('inspection');
  const { Icon } = getActionMeta(action.type);

  return (
    <div className="grid grid-cols-[2rem_1fr] @sm/sec:grid-cols-[2.25rem_1fr] gap-x-3 gap-y-1 pt-4 pb-5">
      <span
        className={cn(
          'inline-flex size-7 items-center justify-center rounded-full self-start mt-0.5',
          actionChipClass(action.type),
        )}
      >
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-medium text-foreground leading-tight">
          {KNOWN_ACTION_LABELS.has(action.type)
            ? t(`actionsCard.actionLabels.${action.type}`)
            : action.type}
        </h3>
        <div className="mt-1.5 text-sm text-foreground/80">
          <ActionDetailsView details={action.details} hiveId={action.hiveId} />
        </div>
        {action.notes && (
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed border-l-2 border-border pl-3">
            {action.notes}
          </p>
        )}
      </div>
    </div>
  );
};

// ─── Card ─────────────────────────────────────────────────────────────────────

type ActionsCardProps = {
  actions: ActionResponse[];
};

export const ActionsCard = ({ actions }: ActionsCardProps) => {
  const { t } = useTranslation('inspection');
  if (!actions || actions.length === 0) return null;

  return (
    <InspectionSection
      title={t('form.actions.title')}
      icon={<ClipboardCheck className="size-4" />}
    >
      <div className="-mt-4 divide-y divide-border/70">
        {actions.map(action => (
          <ActionItem key={action.id} action={action} />
        ))}
      </div>
    </InspectionSection>
  );
};
