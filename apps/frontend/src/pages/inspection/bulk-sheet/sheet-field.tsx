import type { SheetColumn, InspectionMode, SheetRow } from './columns';
import {
  BooleanCell,
  NumberCell,
  PatternCell,
  TextCell,
  type CellPosition,
} from './sheet-cells';

interface SheetFieldProps {
  column: SheetColumn;
  mode: InspectionMode;
  row: SheetRow | undefined;
  label: string;
  position: CellPosition;
  disabled?: boolean;
  placeholder?: string;
  onChange: (value: unknown) => void;
}

/** Renders the editor for one sheet column in one hive's row. */
export const SheetField = ({
  column,
  mode,
  row,
  label,
  position,
  disabled,
  placeholder,
  onChange,
}: SheetFieldProps) => {
  const common = { label, position, disabled, onChange };

  switch (column.kind) {
    case 'number':
      return (
        <NumberCell
          {...common}
          value={row?.observations[column.key]}
          max={column.max?.[mode]}
          placeholder={placeholder}
        />
      );
    case 'boolean':
      return <BooleanCell {...common} value={row?.observations[column.key]} />;
    case 'pattern':
      return <PatternCell {...common} value={row?.observations.broodPattern} />;
    case 'text':
      return <TextCell {...common} value={row?.notes} />;
  }
};
