import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AppliedIngredientTotal } from 'shared-schemas';
import { EditorialCardStrip } from '@/components/common/editorial-card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  type HiveTreatmentSummary,
  useHiveTreatmentSummary,
} from '@/api/hooks/useTreatmentProducts';
import { useDateFormat } from '@/hooks/use-date-format';

/** Human-readable mass: mg below 1 g, otherwise g with up to 2 decimals. */
function formatMass(mg: number): string {
  if (mg < 1000) return `${Math.round(mg)} mg`;
  const g = mg / 1000;
  return `${g >= 100 ? g.toFixed(0) : g.toFixed(2)} g`;
}

function Withdrawal({
  withdrawal,
}: {
  readonly withdrawal: HiveTreatmentSummary['withdrawal'];
}) {
  const { t } = useTranslation('hive');
  const { formatDate } = useDateFormat();

  if (!withdrawal.inWithdrawal) {
    return (
      <span data-test="withdrawal-clear">
        {t('treatmentSummary.safeToHarvest')}
      </span>
    );
  }

  return (
    <span className="font-medium" data-test="withdrawal-active">
      {t('treatmentSummary.inWithdrawal', {
        date: withdrawal.until ? formatDate(withdrawal.until) : '',
        product: withdrawal.product?.name ?? '',
      })}
    </span>
  );
}

function IngredientTotals({
  totals,
}: {
  readonly totals: AppliedIngredientTotal[];
}) {
  const { t } = useTranslation('hive');
  const incomplete = totals.reduce((sum, it) => sum + it.incompleteCount, 0);

  return (
    <div className="space-y-1 text-xs">
      <ul
        className="flex flex-wrap gap-x-4 gap-y-1"
        aria-label={t('treatmentSummary.title')}
        data-test="ingredient-totals"
      >
        {totals.map(it => (
          <li key={it.activeIngredientId}>
            {it.name}{' '}
            <span className="font-medium tabular-nums">
              {formatMass(it.totalMg)}
            </span>
          </li>
        ))}
      </ul>
      {incomplete > 0 && (
        <p className="flex items-start gap-1.5 text-warning-foreground">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          {t('treatmentSummary.incompleteHint', { n: incomplete })}
        </p>
      )}
    </div>
  );
}

function StatusIcon({ data }: { readonly data: HiveTreatmentSummary }) {
  if (!data.withdrawal.product) {
    return <FlaskConical className="size-4 shrink-0" aria-hidden />;
  }
  return data.withdrawal.inWithdrawal ? (
    <ShieldAlert className="size-4 shrink-0" aria-hidden />
  ) : (
    <ShieldCheck
      className="size-4 shrink-0 text-success-foreground"
      aria-hidden
    />
  );
}

/**
 * Bottom line of the hive card: whether honey can be harvested, and the active
 * ingredients applied so far. A warning during a withdrawal period, one quiet
 * line afterwards, nothing for an untreated hive.
 */
export function TreatmentSummary({ hiveId }: { readonly hiveId: string }) {
  const { t } = useTranslation(['hive', 'common']);
  const { data, isPending, refetch } = useHiveTreatmentSummary(hiveId);

  if (isPending) return null;

  if (!data) {
    return (
      <EditorialCardStrip
        muted
        className="flex flex-wrap items-center justify-between gap-2"
      >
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
      </EditorialCardStrip>
    );
  }

  const { withdrawal, ingredientTotals } = data;
  if (!withdrawal.product && ingredientTotals.length === 0) return null;

  return (
    <EditorialCardStrip
      muted
      data-test="treatment-summary-card"
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm',
        withdrawal.inWithdrawal
          ? 'bg-warning-muted text-warning-foreground'
          : 'text-muted-foreground',
      )}
    >
      <div className="flex items-center gap-2">
        <StatusIcon data={data} />
        {withdrawal.product ? (
          <Withdrawal withdrawal={withdrawal} />
        ) : (
          t('hive:treatmentSummary.title')
        )}
      </div>
      {ingredientTotals.length > 0 && (
        <IngredientTotals totals={ingredientTotals} />
      )}
    </EditorialCardStrip>
  );
}
