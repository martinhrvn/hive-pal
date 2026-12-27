import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Split, Sprout } from 'lucide-react';
import type { HiveDetailResponse } from 'shared-schemas';
import { StatusPill } from '@/components/common/status-pill';

/**
 * Split provenance badges shown under the hive name: where a hive was split
 * from (its mother) and which hives were split off from it (its offspring).
 * An optional origin marker, hidden entirely when the hive has neither.
 */
export const HiveProvenance = ({ hive }: { hive: HiveDetailResponse }) => {
  const { t } = useTranslation('hive');
  const parent = hive.parentHive;
  const offspring = hive.offspring ?? [];

  if (!parent && offspring.length === 0) return null;

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
      {parent ? (
        <StatusPill asChild size="sm">
          <Link
            to={`/hives/${parent.id}`}
            title={t('split.provenanceFromTitle', { name: parent.name })}
          >
            <Split aria-hidden />
            {t('split.provenanceFrom')}
            <span className="text-foreground">{parent.name}</span>
          </Link>
        </StatusPill>
      ) : null}

      {offspring.length > 0 ? (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Sprout className="size-3.5 shrink-0" aria-hidden />
            {t('split.provenanceOffspring')}:
          </span>
          {offspring.map(child => (
            <StatusPill
              key={child.id}
              asChild
              size="sm"
              className={
                child.status === 'ARCHIVED' ? undefined : 'text-foreground'
              }
            >
              <Link to={`/hives/${child.id}`}>{child.name}</Link>
            </StatusPill>
          ))}
        </span>
      ) : null}
    </div>
  );
};
