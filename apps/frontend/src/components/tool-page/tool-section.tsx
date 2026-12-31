import { cn } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface ToolSectionProps {
  readonly title: string;
  readonly description?: string;
  readonly icon?: React.ReactNode;
  readonly children: React.ReactNode;
  readonly className?: string;
}

/** One step of a tool page: a titled card around its inputs or results. */
export function ToolSection({
  title,
  description,
  icon,
  children,
  className,
}: ToolSectionProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

interface OptionPillsProps {
  /** Names the group for screen readers. */
  readonly label: string;
  readonly children: React.ReactNode;
}

/** A row of `Pill` options. */
export function OptionPills({ label, children }: OptionPillsProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {children}
    </div>
  );
}

const TILE_TONES = {
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300',
  green: 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300',
  neutral: 'bg-muted text-foreground',
} as const;

interface ResultTileProps {
  readonly label: string;
  readonly value: string;
  readonly detail?: string;
  readonly tone?: keyof typeof TILE_TONES;
}

/** One headline number of a result. */
export function ResultTile({
  label,
  value,
  detail,
  tone = 'neutral',
}: ResultTileProps) {
  return (
    <div className={cn('rounded-lg p-4 text-center', TILE_TONES[tone])}>
      <div className="mb-1 text-sm text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
      {detail && (
        <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
      )}
    </div>
  );
}
