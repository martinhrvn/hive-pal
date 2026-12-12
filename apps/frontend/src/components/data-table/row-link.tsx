import type { ComponentProps, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';

/**
 * A link that stretches over its whole table row, so clicking any cell opens
 * it while the row keeps one real, focusable `<a>`. Put it in one cell of a
 * `DataTable` row. Other interactive elements in the row need
 * `relative z-10` to stay clickable above it.
 */
export function RowLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        'font-medium after:absolute after:inset-0 after:rounded-sm focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset',
        className,
      )}
      {...props}
    />
  );
}

/**
 * The muted "Details ›" hint for the last cell of a row that has a
 * {@link RowLink}. Decorative: the link itself carries the row's name.
 */
export function RowLinkHint({ children }: { readonly children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="inline-flex items-center gap-1 text-sm text-muted-foreground"
    >
      {children}
      <ChevronRight className="size-4" />
    </span>
  );
}
