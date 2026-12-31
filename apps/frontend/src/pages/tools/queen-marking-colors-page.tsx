import { useState } from 'react';
import { CalendarIcon, Palette } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ToolNumberField, ToolPage, ToolSection } from '@/components/tool-page';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCurrentYear } from '@/hooks/use-current-year';
import { getQueenColorClass, getQueenColorForYear } from '@/lib/queen-utils';
import { cn } from '@/lib/utils';

const NS = 'tools.queenColors';

/** The scheme repeats every five years, starting with white for 1 and 6. */
const LAST_DIGITS = [
  [1, 6],
  [2, 7],
  [3, 8],
  [4, 9],
  [5, 0],
] as const;

const CYCLE_YEARS = 5;

function ColorDot({
  color,
  className,
}: Readonly<{ color: string | null; className?: string }>) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block shrink-0 rounded-full border border-gray-600',
        getQueenColorClass(color),
        className,
      )}
    />
  );
}

export function QueenMarkingColorsPage() {
  const { t } = useTranslation(['common', 'queen']);
  const currentYear = useCurrentYear();
  // Undefined until edited; null while the field is empty or invalid.
  const [editedYear, setEditedYear] = useState<number | null>();
  const year = editedYear === undefined ? currentYear : editedYear;
  const color = getQueenColorForYear(year);

  return (
    <ToolPage ns={NS} path="/tools/queen-marking-colors" kind="reference">
      <ToolSection
        icon={<CalendarIcon className="h-5 w-5" />}
        title={t(`${NS}.year.title`)}
      >
        <div className="flex flex-wrap items-start gap-8">
          <ToolNumberField
            integer
            min={1900}
            max={2999}
            label={t(`${NS}.year.label`)}
            value={year}
            onChange={setEditedYear}
          />
          <div aria-live="polite" className="flex items-center gap-4">
            {year !== null && color && (
              <>
                <ColorDot color={color} className="size-16" />
                <div>
                  <p className="text-2xl font-bold">
                    {t(`queen:colors.${color}`)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t(`${NS}.year.sameColor`, {
                      previous: year - CYCLE_YEARS,
                      next: year + CYCLE_YEARS,
                    })}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </ToolSection>

      <ToolSection
        icon={<Palette className="h-5 w-5" />}
        title={t(`${NS}.table.title`)}
        description={t(`${NS}.table.description`)}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t(`${NS}.table.color`)}</TableHead>
              <TableHead>{t(`${NS}.table.digits`)}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {LAST_DIGITS.map(([first, second]) => {
              const rowColor = getQueenColorForYear(first);
              return (
                <TableRow
                  key={first}
                  data-state={rowColor === color ? 'selected' : undefined}
                >
                  <TableCell>
                    <span className="flex items-center gap-2 font-medium">
                      <ColorDot color={rowColor} className="size-4" />
                      {t(`queen:colors.${rowColor}`)}
                    </span>
                  </TableCell>
                  <TableCell>
                    {t(`${NS}.table.digitPair`, { first, second })}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ToolSection>
    </ToolPage>
  );
}
