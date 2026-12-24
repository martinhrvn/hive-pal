import { Fragment } from 'react';
import type { TFunction } from 'i18next';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Home } from 'lucide-react';
import { useBreadcrumbStore } from '@/stores/breadcrumb-store';
import { useDateFormat } from '@/hooks/use-date-format';

interface BreadcrumbItem {
  label: string;
  path: string;
  isCurrentPage?: boolean;
}

type BreadcrumbContext = ReturnType<
  typeof useBreadcrumbStore.getState
>['context'];

/** Fixed path segments. Those without a `path` link to where they appear. */
const SECTIONS: Record<string, { labelKey: string; path?: string }> = {
  hives: { labelKey: 'navigation.hives', path: '/hives' },
  inspections: { labelKey: 'navigation.inspections', path: '/inspections' },
  queens: { labelKey: 'navigation.queens', path: '/queens' },
  harvests: { labelKey: 'navigation.harvests', path: '/harvests' },
  lots: { labelKey: 'navigation.lots', path: '/harvests/lots' },
  create: { labelKey: 'actions.create' },
  edit: { labelKey: 'actions.edit' },
  schedule: { labelKey: 'navigation.schedule' },
};

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** The name of the open record, or "Details" when it is not loaded. */
const getRecordLabel = (
  id: string,
  { hive, inspection, queen, harvest }: BreadcrumbContext,
  t: TFunction<'common'>,
  formatDate: (date: string) => string,
): string => {
  if (id === hive?.id) return hive.name;
  if (id === inspection?.id) {
    return t('breadcrumbs.inspectionFrom', {
      date: formatDate(inspection.date),
    });
  }
  if (id === queen?.id) return queen.name || t('breadcrumbs.queen');
  if (id === harvest?.id) {
    return t('breadcrumbs.harvestFrom', { date: formatDate(harvest.date) });
  }
  return t('breadcrumbs.details');
};

/** An open inspection is shown under its hive. */
const getInspectionParents = (
  { hive, inspection }: BreadcrumbContext,
  items: BreadcrumbItem[],
  t: TFunction<'common'>,
): BreadcrumbItem[] => {
  if (!hive || !inspection) return [];
  const hives = { label: t('navigation.hives'), path: '/hives' };
  const parent = { label: hive.name, path: `/hives/${hive.id}` };
  return items.some(item => item.path === hives.path)
    ? [parent]
    : [hives, parent];
};

const getBreadcrumbs = (
  pathname: string,
  context: BreadcrumbContext,
  t: TFunction<'common'>,
  formatDate: (date: string) => string,
): BreadcrumbItem[] => {
  const segments = pathname.split('/').filter(Boolean);
  const items: BreadcrumbItem[] = [
    {
      label: t('navigation.home'),
      path: '/',
      isCurrentPage: segments.length === 0,
    },
  ];

  segments.forEach((segment, index) => {
    const path = `/${segments.slice(0, index + 1).join('/')}`;
    const isLast = index === segments.length - 1;
    const section = SECTIONS[segment];

    if (segment === 'inspections') {
      items.push(...getInspectionParents(context, items, t));
    }
    if (section) {
      items.push({
        label: t(section.labelKey as 'navigation.hives'),
        path: section.path ?? path,
        isCurrentPage:
          isLast && !(segment === 'inspections' && context.inspection),
      });
    } else if (UUID.test(segment)) {
      items.push({
        label: getRecordLabel(segment, context, t, formatDate),
        path,
        isCurrentPage: isLast,
      });
    }
  });

  return items;
};

export const Breadcrumbs = () => {
  const location = useLocation();
  const { context } = useBreadcrumbStore();
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  const breadcrumbs = getBreadcrumbs(location.pathname, context, t, formatDate);

  // Don't render breadcrumbs on the homepage
  if (location.pathname === '/') {
    return null;
  }

  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
        {breadcrumbs.map((breadcrumb, index) => (
          <Fragment key={breadcrumb.path}>
            <BreadcrumbItem>
              {breadcrumb.isCurrentPage ? (
                <BreadcrumbPage>
                  {breadcrumb.path === '/' ? (
                    <Home className="h-4 w-4" />
                  ) : (
                    breadcrumb.label
                  )}
                </BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to={breadcrumb.path}>
                    {breadcrumb.path === '/' ? (
                      <Home className="h-4 w-4" />
                    ) : (
                      breadcrumb.label
                    )}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>

            {index < breadcrumbs.length - 1 && <BreadcrumbSeparator />}
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
};
