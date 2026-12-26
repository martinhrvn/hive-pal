import { type SubmitEvent, useEffect, useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { useNavigate, Link, useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PublicFooter } from '@/components/layout/public-footer';
import { authClient } from '@/lib/auth-client';
import {
  getAuthConfig,
  hasSsoOptions,
  isSignUpAvailable,
} from '@/lib/auth-config';
import { SsoButtons, SsoDivider } from '@/components/auth/sso-button';
import { useSsoErrorMessage } from '@/components/auth/use-sso-error-message';
import { getOAuthResumeUrl } from '@/lib/oauth-resume';
import { trackEvent } from '@/lib/analytics';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [busy, setBusy] = useState<null | 'password' | 'magic' | 'passkey'>(
    null,
  );
  const { t } = useTranslation('auth');

  const navigate = useNavigate();
  const location = useLocation();
  const { login, isSessionVerified } = useAuth();
  const [searchParams] = useSearchParams();
  const ssoError = useSsoErrorMessage(searchParams.get('error'));
  const { localLoginEnabled } = getAuthConfig();
  const ssoShown = hasSsoOptions('signIn');
  const showSignUpLink = isSignUpAvailable();

  // An OAuth client (e.g. Claude over MCP) sent the user here to sign in:
  // every sign-in method then returns to its authorization request.
  const oauthResumeUrl = getOAuthResumeUrl(location.search);
  // Otherwise go back to the page that required login, default to '/'
  const from = oauthResumeUrl ?? (location.state?.from?.pathname || '/');

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy('password');
    try {
      const success = await login(username, password, from);
      if (!success) {
        setError(t('login.invalidCredentials'));
      } else {
        trackEvent('Login Success', { method: 'password' });
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(t('login.invalidCredentials'));
    } finally {
      setBusy(null);
    }
  };

  const handleMagicLink = async () => {
    setError('');
    if (!username) {
      setError(t('login.magicLink.emailRequired'));
      return;
    }
    setBusy('magic');
    try {
      const result = await authClient.signIn.magicLink({
        email: username,
        callbackURL: from,
      });
      if (result.error) {
        setError(result.error.message ?? t('login.magicLink.failed'));
      } else {
        setMagicLinkSent(true);
        trackEvent('Magic Link Requested');
      }
    } finally {
      setBusy(null);
    }
  };

  const handlePasskey = async () => {
    setError('');
    setBusy('passkey');
    try {
      const result = await authClient.signIn.passkey();
      if (result?.error) {
        setError(result.error.message ?? t('login.passkey.failed'));
      } else {
        trackEvent('Login Success', { method: 'passkey' });
        window.location.href = from;
      }
    } catch (err) {
      console.error('Passkey error:', err);
      setError(t('login.passkey.failed'));
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    // Only a confirmed session: with an expired one the app would send the user
    // straight back here.
    if (!isSessionVerified) return;
    // The authorize endpoint is a backend route, not an SPA page.
    if (oauthResumeUrl) window.location.replace(oauthResumeUrl);
    else navigate(from);
  }, [isSessionVerified, oauthResumeUrl, from, navigate]);

  return (
    <div className="min-h-screen w-full flex flex-col justify-center relative overflow-hidden">
      <title>{t('login.meta.title')}</title>
      <meta name="description" content={t('login.meta.description')} />
      <link rel="canonical" href="https://hivepal.app/login" />
      {/* Background Image with Overlay */}
      <div className="absolute inset-0 bg-cover bg-center bg-[url('/hero2.jpg')]"></div>
      <div className="absolute inset-0 bg-gradient-to-br from-amber-900/80 via-black/70 to-amber-900/80"></div>

      {/* Content */}
      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="text-5xl">🐝</div>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">{t('brand')}</h1>
          <h2 className="text-lg text-amber-200">{t('login.title')}</h2>
        </div>

        <div className="backdrop-blur-md bg-white/10 py-8 px-4 shadow-2xl rounded-xl sm:px-10 border border-white/20">
          {ssoError && (
            <div className="mb-6 text-red-300 text-sm bg-red-900/30 rounded p-2">
              {ssoError}
            </div>
          )}

          {ssoShown && (
            <div className={localLoginEnabled ? 'mb-6 space-y-6' : ''}>
              <SsoButtons
                mode="signIn"
                redirectTo={from}
                errorPath="/login"
                oidcClassName="bg-amber-500 hover:bg-amber-600 text-white"
              />
              {localLoginEnabled && <SsoDivider label={t('sso.or')} />}
            </div>
          )}

          {localLoginEnabled && (
            <>
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div>
                  <Label htmlFor="email" className="text-white/90">
                    {t('login.email')}
                  </Label>
                  <div className="mt-1">
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      required
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      placeholder={t('login.email')}
                      className="bg-white/90 border-white/30 placeholder:text-gray-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-white/90">
                      {t('login.password')}
                    </Label>
                    <Link
                      to="/forgot-password"
                      className="text-sm text-amber-300 hover:text-amber-200"
                    >
                      {t('login.forgotPassword')}
                    </Link>
                  </div>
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

                {error && (
                  <div className="text-red-300 text-sm bg-red-900/30 rounded p-2">
                    {error}
                  </div>
                )}

                <div>
                  <Button
                    type="submit"
                    className="w-full bg-amber-500 hover:bg-amber-600 text-white shadow-lg"
                    disabled={busy !== null}
                  >
                    {busy === 'password' ? '…' : t('login.submit')}
                  </Button>
                </div>
              </form>

              {magicLinkSent ? (
                <div className="mt-6 p-3 text-center bg-emerald-900/40 border border-emerald-400/30 rounded text-sm text-emerald-100">
                  {t('login.magicLink.sent')}
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-white/20" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase tracking-wider">
                      <span className="bg-transparent px-2 text-white/60">
                        {t('sso.or')}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full bg-white/10 border-white/30 text-white hover:bg-white/20"
                    onClick={handleMagicLink}
                    disabled={busy !== null}
                  >
                    {busy === 'magic' ? '…' : t('login.magicLink.submit')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full bg-white/10 border-white/30 text-white hover:bg-white/20"
                    onClick={handlePasskey}
                    disabled={busy !== null}
                  >
                    {busy === 'passkey' ? '…' : t('login.passkey.submit')}
                  </Button>
                </div>
              )}
            </>
          )}

          {showSignUpLink && (
            <div className="mt-6 text-center">
              <p className="text-white/80">
                {t('login.noAccount')}{' '}
                <Link
                  to="/register"
                  className="text-amber-300 hover:text-amber-200 underline"
                >
                  {t('login.signUp')}
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
      <PublicFooter />
    </div>
  );
};

export default LoginPage;
