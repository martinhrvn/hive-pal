import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { useLocalizedPath } from '@/hooks/use-language-navigation';
import { cn } from '@/lib/utils';

const LINK_FOCUS =
  'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-white';

/** Brand and title above the sign-in and sign-up forms, with a way back to the main page. */
export function AuthPageHeader({
  title,
  titleClassName,
}: Readonly<{ title: string; titleClassName?: string }>) {
  const { t } = useTranslation(['auth', 'common']);
  const homePath = useLocalizedPath()('/');

  return (
    <div className="mb-8 pt-4 text-center">
      <div className="mb-4 flex">
        <Link
          to={homePath}
          className={cn(
            LINK_FOCUS,
            'inline-flex items-center gap-1.5 py-2 text-sm text-white/80 hover:text-white',
          )}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('common:errorPage.backToHome')}
        </Link>
      </div>
      <h1 className="mb-2 text-3xl font-bold text-white">
        <Link to={homePath} className={cn(LINK_FOCUS, 'inline-block')}>
          <span className="mb-4 block text-5xl" aria-hidden="true">
            🐝
          </span>
          {t('auth:brand')}
        </Link>
      </h1>
      <h2 className={cn('text-lg', titleClassName)}>{title}</h2>
    </div>
  );
}
