import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { LayoutGrid, Plus, X } from 'lucide-react';
import { HiveWithBoxesResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/dashboard/empty-state';
import { LoadErrorState } from '@/components/dashboard/load-error-state';
import { useHivesWithBoxes, useMoveHive } from '@/api/hooks';
import { useApiaryPermission } from '@/hooks/useApiaryPermission';
import { cellKey, groupHivesByCell } from '@/lib/hive-cells';
import { cn } from '@/lib/utils';
import { HiveCard } from './hive-card';

interface HivesLayoutProps {
  apiaryId: string;
  inspectionType?: 'subjective' | 'data_driven';
}

const INITIAL_ROWS = 5;
const INITIAL_COLS = 5;
const SKELETON_CELLS = Array.from({ length: INITIAL_COLS * 2 }, (_, i) => i);

// As wide as a hive card, so neighbours never overlap.
const gridStyle = (cols: number) => ({
  gridTemplateColumns: `repeat(${cols}, minmax(140px, 1fr))`,
});

/** Placeholder shaped like the top of the grid, shown while hives load. */
const LayoutSkeleton = () => (
  <div className="grid w-fit gap-2" style={gridStyle(INITIAL_COLS)}>
    {SKELETON_CELLS.map(cell => (
      <Skeleton key={cell} className="h-20 min-w-[140px]" />
    ))}
  </div>
);

type DraggableHiveProps = {
  hive: HiveWithBoxesResponse;
  isSubjective: boolean;
  isDragging: boolean;
  /** Viewers see the layout but cannot rearrange it. */
  canEdit: boolean;
  onDragStart: (hive: HiveWithBoxesResponse) => void;
  onDragEnd: () => void;
  className?: string;
  children?: React.ReactNode;
} & Omit<React.ComponentProps<'div'>, 'onDragStart' | 'onDragEnd'>;

/** A hive card that can be picked up, on the grid or in the unplaced card. */
const DraggableHive = ({
  hive,
  isSubjective,
  isDragging,
  canEdit,
  onDragStart,
  onDragEnd,
  className,
  children,
  ...props
}: DraggableHiveProps) => (
  <div
    {...props}
    className={className}
    draggable={canEdit}
    onDragStart={e => {
      e.dataTransfer.setData('text/plain', hive.id);
      onDragStart(hive);
    }}
    onDragEnd={onDragEnd}
  >
    <HiveCard
      hive={hive}
      isSubjective={isSubjective}
      isDragging={isDragging}
      className={cn(!canEdit && 'cursor-default')}
    />
    {children}
  </div>
);

type EmptyCellProps = {
  row: number;
  col: number;
  canEdit: boolean;
  onDropHive: (hiveId: string, row: number, col: number) => void;
};

/** An empty grid cell: a drop target for a dragged hive. */
const EmptyCell = ({ row, col, canEdit, onDropHive }: EmptyCellProps) => (
  <div
    data-testid="layout-cell"
    data-row={row}
    data-col={col}
    className={cn(
      'flex min-h-20 min-w-[140px] items-center justify-center rounded-md border border-dashed border-muted-foreground/20 transition-colors',
      canEdit && 'hover:border-muted-foreground/30 hover:bg-muted/20',
    )}
    onDragOver={canEdit ? e => e.preventDefault() : undefined}
    onDrop={
      canEdit
        ? e => {
            e.preventDefault();
            const hiveId = e.dataTransfer.getData('text/plain');
            if (hiveId) onDropHive(hiveId, row, col);
          }
        : undefined
    }
  >
    {canEdit && <Plus className="size-4 text-muted-foreground/20" />}
  </div>
);

export const HivesLayout = ({
  apiaryId,
  inspectionType = 'data_driven',
}: HivesLayoutProps) => {
  const { t } = useTranslation(['hive', 'onboarding']);
  const {
    data: rawHives,
    isPending,
    refetch,
  } = useHivesWithBoxes({
    apiaryId,
    includeInactive: true,
  });
  const { canEdit } = useApiaryPermission(apiaryId);
  const isSubjective = inspectionType === 'subjective';
  const { mutate: moveHive } = useMoveHive();
  const [draggedHiveId, setDraggedHiveId] = useState<string | null>(null);

  const { hivesGrid, unpositionedHives, rows, cols, isEmpty } = useMemo(() => {
    const { cells, unpositioned } = groupHivesByCell(rawHives ?? []);
    const grid = new Map<string, HiveWithBoxesResponse>();
    let maxRow = 0;
    let maxCol = 0;

    // A cell shows one hive. Any others placed there wait with the unpositioned
    // hives, where they can be seen and dragged to a free cell.
    for (const [key, [hive, ...others]] of cells) {
      grid.set(key, hive);
      unpositioned.push(...others);
      maxRow = Math.max(maxRow, hive.positionRow ?? 0);
      maxCol = Math.max(maxCol, hive.positionCol ?? 0);
    }

    // Start with 5x5 and keep one free row and column past the outermost
    // hive, so there is always room to grow.
    return {
      hivesGrid: grid,
      unpositionedHives: unpositioned,
      rows: Math.max(INITIAL_ROWS, maxRow + 2),
      cols: Math.max(INITIAL_COLS, maxCol + 2),
      isEmpty: unpositioned.length === 0 && grid.size === 0,
    };
  }, [rawHives]);

  const handleDropHive = (hiveId: string, row: number, col: number) => {
    moveHive(
      { id: hiveId, apiaryId, cell: { row, col } },
      { onError: () => toast.error(t('layout.moveFailed')) },
    );
  };

  const handleRemoveHivePosition = (hiveId: string) => {
    moveHive(
      { id: hiveId, apiaryId, cell: null },
      { onError: () => toast.error(t('layout.removeFailed')) },
    );
  };

  const handleDragStart = (hive: HiveWithBoxesResponse) =>
    setDraggedHiveId(hive.id);
  const handleDragEnd = () => setDraggedHiveId(null);

  if (isPending) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">{t('layout.title')}</h2>
        <LayoutSkeleton />
      </div>
    );
  }

  if (!rawHives) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">{t('layout.title')}</h2>
        <LoadErrorState
          title={t('onboarding:empty.loadError.hives')}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">{t('layout.title')}</h2>
        <EmptyState
          icon={<LayoutGrid />}
          title={t('layout.noHivesInApiary')}
          description={t('layout.dragToOrganize')}
        >
          {canEdit && (
            <Button asChild>
              <Link to="/hives/create">{t('list.createFirst')}</Link>
            </Button>
          )}
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t('layout.title')}</h2>
        <p className="text-sm text-muted-foreground">
          {t('layout.grid')}: {rows} × {cols}
        </p>
      </div>

      {/* The padding keeps the remove buttons, which stick out, unclipped. */}
      <div className="max-h-[600px] overflow-auto pt-2 pr-2">
        <div className="grid w-fit gap-2" style={gridStyle(cols)}>
          {Array.from({ length: rows }, (_, row) =>
            Array.from({ length: cols }, (_, col) => {
              const hive = hivesGrid.get(cellKey(row, col));
              if (!hive) {
                return (
                  <EmptyCell
                    key={`${row}-${col}`}
                    row={row}
                    col={col}
                    canEdit={canEdit}
                    onDropHive={handleDropHive}
                  />
                );
              }
              return (
                <DraggableHive
                  key={`${row}-${col}`}
                  data-testid="layout-cell"
                  data-row={row}
                  data-col={col}
                  className="group relative"
                  hive={hive}
                  isSubjective={isSubjective}
                  isDragging={draggedHiveId === hive.id}
                  canEdit={canEdit}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                >
                  {canEdit && (
                    // Hidden until hovered or focused; always shown on touch
                    // screens, which have no hover.
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute -top-2 -right-2 size-6 border bg-background opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                      aria-label={t('layout.removeFromLayout', {
                        name: hive.name,
                      })}
                      onClick={() => handleRemoveHivePosition(hive.id)}
                    >
                      <X className="size-3" />
                    </Button>
                  )}
                </DraggableHive>
              );
            }),
          )}
        </div>
      </div>

      {unpositionedHives.length > 0 && (
        <Card className="gap-3 p-4" data-testid="unpositioned-hives">
          <h3 className="text-sm font-medium text-muted-foreground">
            {t('layout.unpositionedHives')}
          </h3>
          <div className="flex flex-wrap gap-3">
            {unpositionedHives.map(hive => (
              <DraggableHive
                key={hive.id}
                hive={hive}
                isSubjective={isSubjective}
                isDragging={draggedHiveId === hive.id}
                canEdit={canEdit}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
