import { Fragment, type ReactNode } from 'react';
import { cellKey, type HiveCells, type PlaceableHive } from '@/lib/hive-cells';

/** Hives where they stand in the apiary, cropped to the cells in use. */
export const HiveGrid = <T extends PlaceableHive>({
  cells,
  renderHive,
}: {
  cells: HiveCells<T>;
  renderHive: (hive: T) => ReactNode;
}) => {
  let minRow = Infinity;
  let minCol = Infinity;
  let maxRow = -1;
  let maxCol = -1;
  for (const [{ positionRow, positionCol }] of cells.values()) {
    const row = positionRow ?? 0;
    const col = positionCol ?? 0;
    minRow = Math.min(minRow, row);
    minCol = Math.min(minCol, col);
    maxRow = Math.max(maxRow, row);
    maxCol = Math.max(maxCol, col);
  }
  if (maxRow < 0) return null;

  const rows = maxRow - minRow + 1;
  const cols = maxCol - minCol + 1;

  return (
    // Positioned, so the hives' sr-only labels scroll with it, not the page
    <div className="relative max-h-[500px] overflow-auto">
      <div
        className="mx-auto grid w-fit gap-3 p-2"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(100px, 1fr))` }}
      >
        {Array.from({ length: rows * cols }, (_, index) => {
          const key = cellKey(
            minRow + Math.floor(index / cols),
            minCol + (index % cols),
          );
          return (
            <div
              key={key}
              className="flex min-h-20 items-center justify-center"
            >
              {/* Usually one; hives sharing a cell are shown side by side. */}
              {cells.get(key)?.map(hive => (
                <Fragment key={hive.id}>{renderHive(hive)}</Fragment>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};
