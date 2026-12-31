import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/context/auth-context';
import { useSignUpAvailable } from '@/hooks/use-sign-up-available';

interface ToolSignupCardProps {
  readonly title: string;
  /** What Hive Pal keeps track of once this tool has given its answer. */
  readonly body: string;
  readonly cta: string;
  readonly className?: string;
}

/**
 * Tells visitors what Hive Pal does with the thing they just worked out. Shown
 * below the result, only to people who are signed out and can sign up.
 */
export function ToolSignupCard({
  title,
  body,
  cta,
  className,
}: ToolSignupCardProps) {
  const { t } = useTranslation('common');
  const { isLoggedIn } = useAuth();
  const signUpAvailable = useSignUpAvailable();
  if (isLoggedIn || !signUpAvailable) return null;

  return (
    <Card className={className} data-test="tool-signup-card">
      <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {body} {t('tools.shared.freeNote')}
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link to="/register">
            {cta}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
