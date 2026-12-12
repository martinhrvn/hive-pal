# Data table

One table system for the app: a hook that holds the table logic and shadcn
components that render it. It has no table dependency, but the names and state
shapes follow [TanStack Table](https://tanstack.com/table) (`accessorFn`,
`enableSorting`, `SortingState`, `manualSorting`, `onSortingChange`, …), so the
engine can be swapped for it later without changing the pages.

## Usage

```tsx
import {
  DataTable,
  RowLink,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';

// 1. Columns (memoise them).
const columns = useMemo<DataTableColumn<Hive>[]>(
  () => [
    {
      id: 'name',
      header: t('fields.name'),
      accessorFn: hive => hive.name,
      cell: ({ row }) => <RowLink to={`/hives/${row.id}`}>{row.name}</RowLink>,
    },
    {
      id: 'installed',
      header: t('fields.installed'),
      accessorFn: hive => new Date(hive.installationDate),
      cell: ({ row }) => formatDate(row.installationDate),
    },
    {
      id: 'frames',
      header: t('fields.frames'),
      accessorFn: hive => hive.frames,
      meta: { align: 'right' },
    },
  ],
  [t, formatDate],
);

// 2. Data + columns + features.
const table = useDataTable({
  data: hives,
  columns,
  getRowId: hive => hive.id,
  features: {
    sorting: true,
    filtering: true,
    pagination: { pageSize: 25 },
    columnVisibility: 'hives',
  },
});

// 3. Render.
<DataTable
  table={table}
  isLoading={isLoading}
  emptyState={<EmptyState />}
  toolbar={<StatusSelect />}
/>;
```

## Columns

- `accessorFn` is the column's value. It drives sorting, the search filter and
  the default cell, so return what the user sees (a hive name, not its id) and
  a `Date` or number for dates.
- `cell` and `header` override the rendering. A function `header` replaces the
  standard sortable header.
- A column is sortable when it has an `accessorFn` (or a `sortingFn`); opt out
  with `enableSorting: false`. `sortDescFirst` suits counts and scores.
- Only string and number values are searched; opt out with
  `enableGlobalFilter: false`. Hidden columns are still searched.
- `enableHiding: false` keeps a column out of the column menu;
  `meta.defaultHidden` starts it hidden.
- `meta.align: 'right'` right-aligns numeric columns.

## Features

| Feature            | What it adds                                                                       |
| ------------------ | ---------------------------------------------------------------------------------- |
| `sorting`          | Header buttons cycling ascending → descending → unsorted. Empty values sort last.  |
| `filtering`        | A search box; case- and diacritic-insensitive substring match.                     |
| `pagination`       | A pager under the table. A new sort or search returns to the first page.           |
| `columnVisibility` | The "Columns" menu, persisted in localStorage under `hive_pal_table_columns:<id>`. |

With no rows at all, `emptyState` replaces the table. When a search matches
nothing, the header stays and a "No results" row offers to clear the search.

## State

State lives in the hook (`useState`) unless you pass it in. For server-side
sorting, filtering or pagination, own the state, feed it to React Query and set
the matching `manual…` flag so the table shows the state without reordering
the rows:

```tsx
const table = useDataTable({
  data: data?.items,
  columns,
  getRowId: user => user.id,
  features: { sorting: true, pagination: { pageSize: 25 } },
  manualSorting: true,
  manualPagination: true,
  rowCount: data?.total,
  state: { sorting, pagination },
  onSortingChange: setSorting,
  onPaginationChange: setPagination,
});
```

With `manualPagination` the table does not reset the page on a new sort or
search: do it in your `onSortingChange` / `onGlobalFilterChange`, so one user
action is one state update.

## Pieces

- `RowLink` / `RowLinkHint`: a link stretched over the whole row, and the
  "Details ›" hint for its last cell. Other buttons in such a row need
  `relative z-10`.
- `DataTableSearch`, `ColumnVisibilityMenu`: the toolbar parts, for pages that
  lay the toolbar out themselves (pass `showToolbar={false}` to `DataTable`).
- `filterRows`: the search predicate, for content outside the table that
  should follow the same search.
