import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AppliedIngredientTotal } from 'shared-schemas';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusPill } from '@/components/common/status-pill';
import {
  type HiveTreatmentSummary,
  useHiveTreatmentSummary,
} from '@/api/hooks';
import { useDateFormat } from '@/hooks/use-date-format';

/** Human-readable mass: mg below 1 g, otherwise g with up to 2 decimals. */
function formatMass(mg: number): string {
  if (mg < 1000) return `${Math.round(mg)} mg`;
  const g = mg / 1000;
  return `${g >= 100 ? g.toFixed(0) : g.toFixed(2)} g`;
}

function WithdrawalPill({
  withdrawal,
}: {
  readonly withdrawal: HiveTreatmentSummary['withdrawal'];
}) {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();

  if (!withdrawal.inWithdrawal) {
    return (
      <StatusPill
        tone="success"
        className="whitespace-normal"
        data-test="withdrawal-clear"
      >
        <ShieldCheck aria-hidden />
        {t('treatmentSummary.safeToHarvest')}
      </StatusPill>
    );
  }

  return (
    <StatusPill
      tone="danger"
      className="whitespace-normal"
      data-test="withdrawal-active"
    >
      <ShieldAlert aria-hidden />
      {t('treatmentSummary.inWithdrawal', {
        date: withdrawal.until ? formatDate(withdrawal.until) : '',
        product: withdrawal.product?.name ?? '',
      })}
    </StatusPill>
  );
}

function IngredientTotals({
  totals,
}: {
  readonly totals: AppliedIngredientTotal[];
}) {
  const { t } = useTranslation('hive');

  if (totals.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('treatmentSummary.empty')}
      </p>
    );
  }

  return (
    <ul className="divide-y" data-test="ingredient-totals">
      {totals.map(it => (
        <li key={it.activeIngredientId} className="py-1.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span>{it.name}</span>
            <span className="font-medium tabular-nums">
              {formatMass(it.totalMg)}
            </span>
          </div>
          {it.incompleteCount > 0 && (
            <p className="mt-0.5 flex items-start gap-1.5 text-xs text-warning-foreground">
              <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
              {t('treatmentSummary.incompleteHint', { n: it.incompleteCount })}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function SummarySkeleton() {
  const { t } = useTranslation('hive');
  return (
    <div className="space-y-3" role="status">
      <span className="sr-only">{t('treatmentSummary.loading')}</span>
      <Skeleton className="h-6 w-56 rounded-full" />
      {[0, 1].map(row => (
        <div key={row} className="flex items-center justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

function SummaryContent({ hiveId }: { readonly hiveId: string }) {
  const { t } = useTranslation(['hive', 'common']);
  const { data, isPending, refetch } = useHiveTreatmentSummary(hiveId);

  if (isPending) return <SummarySkeleton />;

  if (!data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {t('hive:treatmentSummary.loadFailed')}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
        >
          {t('common:actions.tryAgain')}
        </Button>
      </div>
    );
  }

  return (
    <>
      {data.withdrawal.product && (
        <WithdrawalPill withdrawal={data.withdrawal} />
      )}
      <IngredientTotals totals={data.ingredientTotals} />
    </>
  );
}

/** Applied active ingredients of a hive and its withdrawal status. */
export function TreatmentSummary({ hiveId }: { readonly hiveId: string }) {
  const { t } = useTranslation('hive');
  return (
    <Card data-test="treatment-summary-card">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <FlaskConical className="size-4" aria-hidden />
          {t('treatmentSummary.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <SummaryContent hiveId={hiveId} />
      </CardContent>
    </Card>
  );
}
