import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { countryFlag, countryName } from '@/utils/country';

interface CountryLabelProps {
  code: string | null | undefined;
  className?: string;
}

/** A flag + localized country name, for table cells and map popups. */
export function CountryLabel({ code, className }: Readonly<CountryLabelProps>) {
  const { i18n } = useTranslation();

  if (!code) return null;

  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span aria-hidden>{countryFlag(code)}</span>
      <span>{countryName(code, i18n.language)}</span>
    </span>
  );
}

interface CountryListProps {
  codes: readonly string[];
  className?: string;
}

/** Several countries side by side, wrapping when the cell is narrow. */
export function CountryList({ codes, className }: Readonly<CountryListProps>) {
  if (codes.length === 0) return null;

  return (
    <span className={cn('flex flex-wrap gap-x-3 gap-y-0.5', className)}>
      {codes.map(code => (
        <CountryLabel key={code} code={code} className="whitespace-nowrap" />
      ))}
    </span>
  );
}
