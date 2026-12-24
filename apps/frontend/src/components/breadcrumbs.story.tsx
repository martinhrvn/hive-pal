import { useEffect } from 'react';
import { MemoryRouter } from 'react-router';
import { useBreadcrumbStore } from '@/stores/breadcrumb-store';
import { Breadcrumbs } from './breadcrumbs';

const HIVE = { id: '11111111-1111-4111-8111-111111111111', name: 'Hive A' };
const INSPECTION = {
  id: '22222222-2222-4222-8222-222222222222',
  date: '2026-07-01T10:00:00.000Z',
  hiveId: HIVE.id,
};

export const AtPath = ({
  path,
  withInspection = false,
}: {
  path: string;
  withInspection?: boolean;
}) => {
  const { setHiveContext, setInspectionContext } = useBreadcrumbStore();
  useEffect(() => {
    if (!withInspection) return;
    setHiveContext(HIVE);
    setInspectionContext(INSPECTION);
  }, [withInspection, setHiveContext, setInspectionContext]);

  return (
    <MemoryRouter initialEntries={[path]}>
      <Breadcrumbs />
    </MemoryRouter>
  );
};
