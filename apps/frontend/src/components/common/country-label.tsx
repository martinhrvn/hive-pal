import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { countryFlag, countryName } from '@/utils/country';

interface CountryLabelProps {
  code: string | null | undefined;
  className?: string;
}

/** A flag + localized country name, for table cells and map popups. */
export function CountryLabel({ code, className }: CountryLabelProps) {
  const { i18n } = useTranslation();

  if (!code) return null;

  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span aria-hidden>{countryFlag(code)}</span>
      <span>{countryName(code, i18n.language)}</span>
    </span>
  );
}
