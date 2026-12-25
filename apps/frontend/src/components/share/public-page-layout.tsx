import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useSignUpAvailable } from '@/hooks/use-sign-up-available';

/** Header, content and sign-up prompt of pages opened from a public link. */
export const PublicPageLayout = ({
  children,
}: {
  readonly children: ReactNode;
}) => {
  const { t } = useTranslation('share');
  const signUpAvailable = useSignUpAvailable();

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold">
            <img src="/hive-pal-logo.png" alt="" className="size-8" />
            {t('shared.brand')}
          </Link>
          {signUpAvailable && (
            <Button asChild size="sm">
              <Link to="/register">{t('shared.signUpFree')}</Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        {children}
        {signUpAvailable && (
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="text-center">
              <h3 className="mb-2 text-lg font-semibold">
                {t('shared.cta.title')}
              </h3>
              <p className="mb-4 text-muted-foreground">
                {t('shared.cta.description')}
              </p>
              <Button asChild>
                <Link to="/register">{t('shared.signUpFree')}</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
};

export const PublicPageLoading = () => (
  <div className="flex min-h-screen items-center justify-center bg-muted/30">
    <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

/** A full-page message, such as a link that no longer works. */
export const PublicPageMessage = ({
  title,
  description,
  children,
}: {
  readonly title: string;
  readonly description: string;
  readonly children?: ReactNode;
}) => {
  const { t } = useTranslation('share');
  const signUpAvailable = useSignUpAvailable();

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30">
      <Card className="mx-4 w-full max-w-md">
        <CardContent className="space-y-4 text-center">
          <div className="space-y-2">
            <h1 className="text-xl font-semibold">{title}</h1>
            <p className="text-muted-foreground">{description}</p>
          </div>
          {children ??
            (signUpAvailable && (
              <Button asChild>
                <Link to="/register">{t('shared.notFound.signUp')}</Link>
              </Button>
            ))}
        </CardContent>
      </Card>
    </div>
  );
};
