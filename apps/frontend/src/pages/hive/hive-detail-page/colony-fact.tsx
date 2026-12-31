import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Bug, Check, Crown, Droplets, X } from 'lucide-react';
import type { HiveDetailResponse } from 'shared-schemas';
import { useInspections } from '@/api/hooks/useInspections';
import { BeeIcon } from '@/components/common/bee-icon';
import { Sparkline } from '@/components/common/sparkline';
import { useActions } from '@/api/hooks/useActions';
import { useVarroaSettings } from '@/hooks/use-varroa-settings';
import { getScoreLevelTextClass } from '@/lib/score-level';
import { roundVarroaLoad } from '@/lib/varroa';
import { summarizeHiveVarroa, type VarroaStatus } from '@/lib/varroa-overview';
import { cn } from '@/lib/utils';
import { HiveFact } from './hive-fact';
import { completedInspections } from '@/lib/inspection-order';

const TREND_LENGTH = 10;

const formatScore = (value: number | null | undefined) =>
  value == null ? '—' : String(Math.round(value * 10) / 10);

const Stat = ({
  icon,
  label,
  className,
  children,
}: {
  icon: ReactNode;
  label: string;
  className?: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col-reverse gap-1">
    <dt className="text-xs font-normal text-muted-foreground">{label}</dt>
    <dd
      className={cn(
        'flex items-center gap-1.5 tabular-nums [&>svg]:size-4 [&>svg]:shrink-0',
        className,
      )}
    >
      {icon}
      {children}
    </dd>
  </div>
);

const MITE_STATUS_CLASS: Record<VarroaStatus, string> = {
  high: 'text-destructive-foreground',
  watch: 'text-warning-foreground',
  low: 'text-success-foreground',
  handled: 'text-info-foreground',
  afterTreatment: 'text-info-foreground',
  outdated: 'text-muted-foreground',
};

/** Latest mite load, judged against the apiary's threshold. */
const MiteStat = ({ hiveId }: { hiveId: string }) => {
  const { t } = useTranslation(['hive', 'apiary']);
  const { data: actions } = useActions({ hiveId });
  const settings = useVarroaSettings(hiveId);
  const summary = summarizeHiveVarroa(
    hiveId,
    actions ?? [],
    settings,
    new Date(),
  );
  const perDay = summary?.latest.unit === 'MITES_PER_DAY';

  return (
    <Stat
      icon={<Bug aria-hidden />}
      label={perDay ? t('hive:facts.mitesPerDay') : t('hive:facts.mites')}
      className={MITE_STATUS_CLASS[summary?.status ?? 'outdated']}
    >
      {summary ? (
        <>
          {roundVarroaLoad(summary.latest.value)}
          {!perDay && '%'}
          <span className="sr-only">
            {t(`apiary:varroaOverview.status.${summary.status}`)}
          </span>
        </>
      ) : (
        '—'
      )}
    </Stat>
  );
};

/** Strength, queen, stores and mites at the last inspection, and the strength trend. */
export const ColonyFact = ({ hive }: { hive: HiveDetailResponse }) => {
  const { t } = useTranslation(['hive', 'common']);
  const { data: inspections } = useInspections({ hiveId: hive.id });
  const completed = completedInspections(inspections ?? []);
  const observations = completed.at(-1)?.observations;
  const { populationScore, storesScore, queenScore } = hive.hiveScore ?? {};
  const hasScore =
    populationScore != null || storesScore != null || queenScore != null;

  // Calculated 0–10 scores when there are any, else what was written down.
  const strength = hasScore ? populationScore : observations?.strength;
  const stores = hasScore ? storesScore : observations?.honeyStores;
  const queenSeen = observations?.queenSeen;
  const scoreClass = (value: number | null | undefined) =>
    hasScore || value == null ? getScoreLevelTextClass(value) : undefined;

  let queen: ReactNode = '—';
  if (hasScore) {
    queen = formatScore(queenScore);
  } else if (queenSeen != null) {
    const QueenIcon = queenSeen ? Check : X;
    queen = (
      <>
        <QueenIcon aria-hidden />
        <span className="sr-only">
          {queenSeen
            ? t('common:timeline.queenSeen')
            : t('common:timeline.queenNotSeen')}
        </span>
      </>
    );
  }

  return (
    <HiveFact
      wide
      label={hasScore ? t('hive:facts.colonyScores') : t('hive:facts.colony')}
      value={
        <dl className="grid grid-cols-4 gap-2">
          <Stat
            icon={<BeeIcon aria-hidden />}
            label={t('hive:facts.strength')}
            className={scoreClass(strength)}
          >
            {formatScore(strength)}
          </Stat>
          <Stat
            icon={<Crown aria-hidden />}
            label={t('hive:scores.queen')}
            className={
              hasScore || queenSeen == null ? scoreClass(queenScore) : undefined
            }
          >
            {queen}
          </Stat>
          <Stat
            icon={<Droplets aria-hidden />}
            label={t('hive:scores.stores')}
            className={scoreClass(stores)}
          >
            {formatScore(stores)}
          </Stat>
          <MiteStat hiveId={hive.id} />
        </dl>
      }
      aside={
        <Sparkline
          className="hidden @5xl/editorial:block"
          values={completed
            .map(i => i.observations?.strength)
            .filter(value => value != null)
            .slice(-TREND_LENGTH)}
        />
      }
    />
  );
};
