import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { usePreferences } from '@/api/hooks/useUserPreferences';
import { useDateFormat } from '@/hooks/use-date-format';

/**
 * Formats dates on public tool pages: in the user's chosen format when they
 * have one. Visitors have none, and a bare 05/06/2027 is ambiguous to them, so
 * they get the month spelled out in the page's language.
 */
export function useToolDateFormat(): (date: Date) => string {
  const { i18n } = useTranslation();
  const { preferences } = usePreferences();
  const { formatDate } = useDateFormat();
  const hasPreference = !!preferences.data?.dateFormat;
  const { language } = i18n;

  return useMemo(() => {
    if (hasPreference) return formatDate;
    const formatter = new Intl.DateTimeFormat(language, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return (date: Date) => formatter.format(date);
  }, [formatDate, hasPreference, language]);
}
