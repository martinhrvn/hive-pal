import { type SubmitEvent, useState, useEffect } from 'react';
import { useAuth } from '@/context/auth-context';
import { useNavigate, Link, useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PublicFooter } from '@/components/layout/public-footer';
import { getAuthConfig, hasSsoOptions } from '@/lib/auth-config';
import { SsoButtons, SsoDivider } from '@/components/auth/sso-button';
import { useSsoErrorMessage } from '@/components/auth/use-sso-error-message';
import { trackEvent } from '@/lib/analytics';
import { PASSWORD_MIN_LENGTH } from 'shared-schemas';

const RegisterPage = () => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [privacyPolicyConsent, setPrivacyPolicyConsent] = useState(false);
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [error, setError] = useState('');
  const { t } = useTranslation('auth');

  const navigate = useNavigate();
  const location = useLocation();
  const { register, isSessionVerified } = useAuth();
  const redirectTo = (location.state as { from?: { pathname?: string } })?.from
    ?.pathname;
  const [searchParams] = useSearchParams();
  const ssoError = useSsoErrorMessage(searchParams.get('error'));
  const { localSignUpEnabled } = getAuthConfig();
  const ssoShown = hasSsoOptions('signUp');

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setError(t('register.passwordMismatch'));
      return;
    }

    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(t('register.passwordTooShort', { count: PASSWORD_MIN_LENGTH }));
      return;
    }

    if (!privacyPolicyConsent) {
      setError(t('register.consent.ageAndPrivacyRequired'));
      return;
    }

    try {
      const success = await register(
        email,
        password,
        name || undefined,
        privacyPolicyConsent,
        newsletterConsent,
        redirectTo,
      );
      if (!success) {
        setError(t('register.registrationFailed'));
      } else {
        trackEvent('Register Success');
      }
    } catch (err) {
      console.error('Registration error:', err);
      setError(t('register.errorOccurred'));
    }
  };

  useEffect(() => {
    if (isSessionVerified) {
      navigate('/');
    }
  }, [isSessionVerified, navigate]);

  return (
    <div className="w-full min-h-screen flex flex-col justify-center relative overflow-hidden">
      <title>{t('register.meta.title')}</title>
      <meta name="description" content={t('register.meta.description')} />
      <link rel="canonical" href="https://hivepal.app/register" />
      <meta property="og:title" content={t('register.meta.title')} />
      <meta
        property="og:description"
        content={t('register.meta.ogDescription')}
      />
      <meta property="og:url" content="https://hivepal.app/register" />
      {/* Background Image with Overlay */}
      <div className="absolute inset-0 bg-cover bg-center bg-[url('/hero.jpg')]"></div>
      <div className="absolute inset-0 bg-gradient-to-br from-green-900/80 via-black/70 to-green-900/80"></div>

      {/* Content */}
      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="text-5xl">🐝</div>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">{t('brand')}</h1>
          <h2 className="text-lg text-green-200">{t('register.title')}</h2>
        </div>

        {(error || ssoError) && (
          <div className="text-red-300 text-sm bg-red-900/30 rounded p-2 mb-4 text-center">
            {error || ssoError}
          </div>
        )}

        <div className="backdrop-blur-md bg-white/10 py-8 px-4 shadow-2xl rounded-xl sm:px-10 border border-white/20">
          {ssoShown && (
            <div className={localSignUpEnabled ? 'mb-6 space-y-6' : ''}>
              <SsoButtons
                mode="signUp"
                redirectTo={redirectTo}
                errorPath="/register"
                oidcClassName="bg-green-600 hover:bg-green-700 text-white"
              />
              {localSignUpEnabled && <SsoDivider label={t('sso.or')} />}
            </div>
          )}

          {!localSignUpEnabled && !ssoShown && (
            <p className="text-white/80 text-center">
              {t('sso.registrationClosed')}
            </p>
          )}

          {localSignUpEnabled && (
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div>
                <Label htmlFor="email" className="text-white/90">
                  {t('register.email')}
                </Label>
                <div className="mt-1">
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder={t('register.emailPlaceholder')}
                    className="bg-white/90 border-white/30 placeholder:text-gray-500"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="name" className="text-white/90">
                  {t('register.displayName')}
                </Label>
                <div className="mt-1">
                  <Input
                    id="name"
                    name="name"
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder={t('register.displayNamePlaceholder')}
                    className="bg-white/90 border-white/30 placeholder:text-gray-500"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password" className="text-white/90">
                  {t('register.password')}
                </Label>
                <div className="mt-1">
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="bg-white/90 border-white/30 placeholder:text-gray-500"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="confirmPassword" className="text-white/90">
                  {t('register.confirmPassword')}
                </Label>
                <div className="mt-1">
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className="bg-white/90 border-white/30 placeholder:text-gray-500"
                  />
                </div>
              </div>

              {/* GDPR Consent Checkboxes */}
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="privacy-consent"
                    checked={privacyPolicyConsent}
                    onCheckedChange={checked =>
                      setPrivacyPolicyConsent(checked as boolean)
                    }
                    className="mt-1"
                  />
                  <Label
                    htmlFor="privacy-consent"
                    className="text-white/90 text-sm leading-relaxed cursor-pointer"
                  >
                    {t('register.consent.ageAndPrivacyPolicy')}{' '}
                    <Link
                      to="/privacy-policy"
                      target="_blank"
                      className="text-green-300 hover:text-green-200 underline"
                    >
                      {t('register.consent.privacyPolicyLink')}
                    </Link>
                    {' *'}
                  </Label>
                </div>

                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="newsletter-consent"
                    checked={newsletterConsent}
                    onCheckedChange={checked =>
                      setNewsletterConsent(checked as boolean)
                    }
                    className="mt-1"
                  />
                  <Label
                    htmlFor="newsletter-consent"
                    className="text-white/90 text-sm leading-relaxed cursor-pointer"
                  >
                    {t('register.consent.newsletter')}
                  </Label>
                </div>
              </div>

              <div>
                <Button
                  type="submit"
                  className="w-full bg-green-600 hover:bg-green-700 text-white shadow-lg"
                >
                  {t('register.submit')}
                </Button>
              </div>
            </form>
          )}

          <div className="mt-6 text-center">
            <p className="text-white/80">
              {t('register.hasAccount')}{' '}
              <Link
                to="/login"
                className="text-green-300 hover:text-green-200 underline"
              >
                {t('register.signIn')}
              </Link>
            </p>
          </div>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

export default RegisterPage;
