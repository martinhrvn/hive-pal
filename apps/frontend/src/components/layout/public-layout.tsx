import { Link, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Wrench } from 'lucide-react';
import { GithubIcon } from '@/components/icons/github-icon';
import { Button } from '@/components/ui/button';
import { useLocalizedPath } from '@/hooks/use-language-navigation';
import { LanguageMenu } from '@/components/language-menu';
import { TOOLS, pickTools } from '@/components/tool-page/tools';
import { useSignUpAvailable } from '@/hooks/use-sign-up-available';

// The header has room for two tools, also in longer languages; the footer
// lists them all.
const HEADER_TOOLS = pickTools(['syrup', 'mites']);

export const PublicLayout = () => {
  const localize = useLocalizedPath();
  const { t } = useTranslation('common');
  const signUpAvailable = useSignUpAvailable();
  return (
    <div className="min-h-screen w-full flex flex-col bg-gradient-to-br from-amber-50 to-green-50">
      <header className="bg-white/80 backdrop-blur-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <Link to={localize('/')} className="flex shrink-0 items-center">
              <img
                className="w-10"
                src="/hive-pal-logo.png"
                alt={t('publicLayout.logoAlt')}
              />
              <h1 className="ml-2 hidden text-xl font-semibold whitespace-nowrap text-gray-900 sm:block">
                {t('publicLayout.brand')}
              </h1>
              <span className="ml-3 hidden xl:inline-flex whitespace-nowrap text-xs font-medium bg-green-100 text-green-800 px-2 py-1 rounded-full">
                {t('publicLayout.openSource')}
              </span>
            </Link>
            <nav className="hidden lg:flex items-center space-x-6 whitespace-nowrap">
              <Link
                to={localize('/tools')}
                className="text-gray-600 hover:text-gray-900 flex items-center gap-1 text-sm font-medium"
              >
                <Wrench className="h-4 w-4" />
                {t('publicLayout.freeTools')}
              </Link>
              {HEADER_TOOLS.map(({ to, navKey, icon: Icon }) => (
                <Link
                  key={to}
                  to={localize(to)}
                  className="text-gray-600 hover:text-gray-900 hidden xl:flex items-center gap-1 text-sm font-medium"
                >
                  <Icon className="h-4 w-4" />
                  {t(`navigation.${navKey}`)}
                </Link>
              ))}
              <a
                href="https://docs.hivepal.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-600 hover:text-gray-900 flex items-center gap-1 text-sm font-medium"
              >
                <BookOpen className="h-4 w-4" />
                {t('publicLayout.docs')}
              </a>
            </nav>
            <div className="flex items-center gap-2">
              <LanguageMenu className="text-gray-600 hover:bg-gray-900/5 hover:text-gray-900" />
              <Button variant="outline" size="sm" asChild>
                <Link to="/login">{t('publicLayout.signIn')}</Link>
              </Button>
              {signUpAvailable && (
                <Button
                  asChild
                  size="sm"
                  className="bg-amber-500 hover:bg-amber-600"
                >
                  <Link to="/register">{t('publicLayout.startFree')}</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
          <Outlet />
        </div>
      </main>

      <footer className="bg-gray-900 text-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr_1fr] gap-8">
            <div>
              <div className="flex items-center mb-3">
                <img
                  className="w-10"
                  src="/hive-pal-logo.png"
                  alt={t('publicLayout.logoAlt')}
                />
                <span className="ml-2 text-lg font-semibold">
                  {t('publicLayout.brand')}
                </span>
              </div>
              <p className="text-gray-400 text-sm leading-6">
                {t('publicLayout.tagline')}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-3">
                {t('publicLayout.freeTools')}
              </h3>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
                {TOOLS.map(({ to, navKey }) => (
                  <li key={to}>
                    <Link
                      to={localize(to)}
                      className="text-gray-400 hover:text-white text-sm"
                    >
                      {t(`navigation.${navKey}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold mb-3">
                {t('publicLayout.project')}
              </h3>
              <ul className="space-y-2">
                <li>
                  <a
                    href="https://docs.hivepal.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-400 hover:text-white text-sm"
                  >
                    {t('publicLayout.documentation')}
                  </a>
                </li>
                <li>
                  <Link
                    to={localize('/releases')}
                    className="text-gray-400 hover:text-white text-sm"
                  >
                    {t('publicLayout.releaseNotes')}
                  </Link>
                </li>
                <li>
                  <a
                    href="https://github.com/martinhrvn/hive-pal"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-400 hover:text-white text-sm inline-flex items-center gap-1"
                  >
                    <GithubIcon className="h-4 w-4" />
                    {t('publicLayout.github')}
                  </a>
                </li>
                <li>
                  <Link
                    to={localize('/privacy-policy')}
                    className="text-gray-400 hover:text-white text-sm"
                  >
                    {t('publicLayout.privacyPolicy')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-6">
            <p className="text-sm text-gray-400 text-center">
              {t('publicLayout.copyright', { year: new Date().getFullYear() })}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
