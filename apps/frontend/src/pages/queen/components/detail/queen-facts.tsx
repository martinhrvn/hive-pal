import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { addDays, parseISO } from 'date-fns';
import {
  QUEEN_CELL_CAPPED_TO_EMERGENCE_DAYS,
  type QueenDetail,
} from 'shared-schemas';
import { EditorialCardStrip } from '@/components/common/editorial-card';
import { useDateFormat } from '@/hooks/use-date-format';
import { QueenColorBadge } from '../queen-color-badge';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="space-y-1">
    <dt className="font-overline text-muted-foreground">{label}</dt>
    <dd className="text-sm font-medium">{children}</dd>
  </div>
);

/** Everything known about the queen, as a header strip; empty values are left out. */
export const QueenFacts = ({ queen }: { queen: QueenDetail }) => {
  const { t } = useTranslation('queen');
  const { formatDate } = useDateFormat();
  // Without a real emergence date, estimate it from the capped cell
  const expectedEmergence =
    !queen.emergedAt && queen.cellCappedAt
      ? addDays(
          parseISO(queen.cellCappedAt),
          QUEEN_CELL_CAPPED_TO_EMERGENCE_DAYS,
        )
      : null;

  const facts: { key: string; label: string; value: ReactNode }[] = [
    { key: 'year', label: t('fields.year'), value: queen.year },
    {
      key: 'color',
      label: t('fields.color'),
      value: queen.color && <QueenColorBadge color={queen.color} />,
    },
    { key: 'marking', label: t('fields.marking'), value: queen.marking },
    {
      key: 'wings',
      label: t('fields.wings'),
      value: queen.clipped ? t('detail.wingsClipped') : null,
    },
    { key: 'source', label: t('fields.source'), value: queen.source },
    { key: 'breeder', label: t('fields.breeder'), value: queen.breeder },
    { key: 'line', label: t('fields.line'), value: queen.line },
    {
      key: 'matingType',
      label: t('fields.matingType'),
      value: queen.matingType && t(`matingType.${queen.matingType}`),
    },
    {
      key: 'matingStation',
      label: t('fields.matingStation'),
      value: queen.matingStation,
    },
    {
      key: 'matedAt',
      label: t('fields.matedAt'),
      value: queen.matedAt && formatDate(queen.matedAt),
    },
    {
      key: 'cellCappedAt',
      label: t('fields.cellCappedAt'),
      value: queen.cellCappedAt && formatDate(queen.cellCappedAt),
    },
    {
      key: 'emergedAt',
      label: t('fields.emergedAt'),
      value: queen.emergedAt && formatDate(queen.emergedAt),
    },
    {
      key: 'expectedEmergence',
      label: t('fields.expectedEmergence'),
      value:
        expectedEmergence &&
        t('detail.approxDate', { date: formatDate(expectedEmergence) }),
    },
    {
      key: 'installedAt',
      label: t('fields.installed'),
      value: queen.installedAt && formatDate(queen.installedAt),
    },
    {
      key: 'replacedAt',
      label: t('fields.replaced'),
      value: queen.replacedAt && formatDate(queen.replacedAt),
    },
  ];

  const known = facts.filter(fact => fact.value != null && fact.value !== '');
  if (known.length === 0) return null;

  return (
    <EditorialCardStrip>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @md/editorial:grid-cols-3 @2xl/editorial:grid-cols-4">
        {known.map(fact => (
          <Fact key={fact.key} label={fact.label}>
            {fact.value}
          </Fact>
        ))}
      </dl>
    </EditorialCardStrip>
  );
};
