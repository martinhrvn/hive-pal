import { useMemo, useState } from 'react';
import { DataTable } from './data-table';
import { useDataTable } from './use-data-table';
import type { DataTableColumn, SortingState } from './types';

interface Hive {
  id: string;
  name: string;
  frames: number | null;
  notes: string;
}

const HIVES: Hive[] = [
  { id: 'h1', name: 'Linden', frames: 8, notes: 'Calm colony' },
  { id: 'h2', name: 'Acacia', frames: 12, notes: 'Needs a super' },
  { id: 'h3', name: 'Meadow', frames: null, notes: 'New split' },
  { id: 'h4', name: 'Orchard', frames: 10, notes: 'Calm, strong' },
  { id: 'h5', name: 'Birch', frames: 6, notes: 'Requeened' },
];

const useColumns = () =>
  useMemo<DataTableColumn<Hive>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        enableHiding: false,
        accessorFn: hive => hive.name,
      },
      {
        id: 'frames',
        header: 'Frames',
        accessorFn: hive => hive.frames,
        enableGlobalFilter: false,
        sortDescFirst: true,
        meta: { align: 'right' },
        cell: ({ row }) => row.frames ?? '—',
      },
      { id: 'notes', header: 'Notes', accessorFn: hive => hive.notes },
    ],
    [],
  );

/** Sorting, search, pagination (2 per page) and the column menu together. */
export const AllFeatures = ({
  tableId = 'story-hives',
}: {
  tableId?: string;
}) => {
  const columns = useColumns();
  const table = useDataTable({
    data: HIVES,
    columns,
    getRowId: hive => hive.id,
    features: {
      sorting: true,
      filtering: true,
      pagination: { pageSize: 2 },
      columnVisibility: tableId,
    },
  });
  return (
    <div className="p-4">
      <DataTable table={table} />
    </div>
  );
};

export const Empty = () => {
  const columns = useColumns();
  const table = useDataTable({
    data: [],
    columns,
    getRowId: hive => hive.id,
    features: { sorting: true, filtering: true },
  });
  return (
    <div className="p-4">
      <DataTable table={table} emptyState={<p>No hives yet</p>} />
    </div>
  );
};

export const Loading = () => {
  const columns = useColumns();
  const table = useDataTable({
    data: undefined,
    columns,
    getRowId: hive => hive.id,
  });
  return (
    <div className="p-4">
      <DataTable table={table} isLoading emptyState={<p>No hives yet</p>} />
    </div>
  );
};

/**
 * Server-driven sorting: the story owns the sort state and the table leaves
 * the rows in the order it is given.
 */
export const ControlledSorting = () => {
  const columns = useColumns();
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useDataTable({
    data: HIVES,
    columns,
    getRowId: hive => hive.id,
    features: { sorting: true },
    manualSorting: true,
    state: { sorting },
    onSortingChange: setSorting,
  });
  return (
    <div className="p-4">
      <DataTable table={table} />
      <span data-test="sorting">{JSON.stringify(sorting)}</span>
    </div>
  );
};
