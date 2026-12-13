import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useNavigate } from 'react-router';
import {
  Globe,
  Bell,
  Palette,
  User,
  Save,
  Loader2,
  Database,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { usePreferences } from '@/api/hooks/useUserPreferences';
import { useDeleteAccount } from '@/api/hooks/useDeleteAccount';
import { useTheme } from '@/context/use-theme';
import type { Theme } from '@/context/theme-context';
import { useAuth } from '@/context/auth-context/use-auth';
import {
  useUpdateUserProfile,
  useUserProfileDetails,
} from '@/api/hooks/useAuth';
import { UserPreferences } from 'shared-schemas';
import { normalizeLanguageCode } from '@/utils/language-utils';
import { countryOptions } from '@/utils/country';
import { LanguageSwitcher } from '@/components/language-switcher';
import { PasskeysCard } from '@/components/passkeys-card';
import { LinkedAccountsCard } from '@/components/auth/linked-accounts-card';
import { useLinkedAccounts } from '@/api/hooks/useAuth';
import { getAuthConfig } from '@/lib/auth-config';
import { FeedTypesCard } from '@/components/feed-types-card';
import { FrameSizesCard } from '@/components/frame-sizes-card';
import { NewsletterConsentCard } from '@/components/newsletter-consent-card';
import { DeleteAccountDialog } from '@/components/common/delete-account-dialog';

// Date format patterns are shown as-is; they are not translatable text.
const DATE_FORMAT_OPTIONS: NonNullable<UserPreferences['dateFormat']>[] = [
  'MM/DD/YYYY',
  'DD/MM/YYYY',
  'YYYY-MM-DD',
];

export const UserSettingsPage = () => {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const { preferences, updatePreferences } = usePreferences();
  const profile = useUserProfileDetails();
  const updateProfile = useUpdateUserProfile();
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const deleteAccount = useDeleteAccount();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { oidcEnabled, localLoginEnabled, socialProviders } = getAuthConfig();
  const { data: linkedAccounts } = useLinkedAccounts();
  // SSO-only accounts have no password to change.
  const hasPassword =
    linkedAccounts?.some(account => account.providerId === 'credential') ??
    true;

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount.mutateAsync();
      toast.success(
        t('settings.accountDeleted', {
          defaultValue: 'Your account has been deleted.',
        }),
      );
      try {
        await logout();
      } catch {
        // Session is already gone server-side; ensure we still leave the app.
        window.location.href = '/login';
      }
    } catch {
      toast.error(
        t('settings.deleteAccountFailed', {
          defaultValue: 'Failed to delete account. Please try again.',
        }),
      );
    }
  };

  const [settings, setSettings] = useState<Omit<UserPreferences, 'theme'>>({
    language: normalizeLanguageCode(i18n.language || 'en'),
    dateFormat: 'MM/DD/YYYY',
    weekStartsOn: 'monday',
    timeFormat: '24h',
    units: 'metric',
    emailNotifications: true,
    pushNotifications: false,
    inspectionReminders: true,
    harvestReminders: true,
  });
  const [country, setCountry] = useState('none');
  const countries = useMemo(
    () => countryOptions(i18n.language),
    [i18n.language],
  );

  // Load preferences from API when available
  useEffect(() => {
    if (preferences.data) {
      setSettings({
        language: normalizeLanguageCode(
          preferences.data.language || i18n.language || 'en',
        ),
        dateFormat: preferences.data.dateFormat || 'MM/DD/YYYY',
        weekStartsOn: preferences.data.weekStartsOn || 'monday',
        timeFormat: preferences.data.timeFormat || '24h',
        units: preferences.data.units || 'metric',
        emailNotifications: preferences.data.emailNotifications ?? true,
        pushNotifications: preferences.data.pushNotifications ?? false,
        inspectionReminders: preferences.data.inspectionReminders ?? true,
        harvestReminders: preferences.data.harvestReminders ?? true,
      });
    }
  }, [preferences.data, i18n.language]);

  useEffect(() => {
    if (profile.data) {
      setCountry(profile.data.country ?? 'none');
    }
  }, [profile.data]);

  const handleSaveSettings = async () => {
    try {
      // Include theme from context with other settings
      await updatePreferences.mutateAsync({
        ...settings,
        theme,
      });
      if (profile.data) {
        await updateProfile.mutateAsync({
          country: country === 'none' ? null : country,
        });
      }
      toast.success(t('messages.changesSaved'), {
        description: t('settings.preferencesUpdated'),
      });
    } catch {
      toast.error(t('messages.errorOccurred'), {
        description: t('settings.failedToSavePreferences'),
      });
    }
  };

  const handleLanguageChange = (value: string) => {
    setSettings({ ...settings, language: normalizeLanguageCode(value) });
  };

  // Show loading state while fetching preferences
  if (preferences.isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">{t('navigation.settings')}</h1>
          <p className="text-muted-foreground">
            {t('settings.managePreferences')}
          </p>
        </div>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">{t('navigation.settings')}</h1>
        <p className="text-muted-foreground">
          {t('settings.managePreferences')}
        </p>
      </div>

      <div className="space-y-6">
        {/* General Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              {t('settings.generalSettings')}
            </CardTitle>
            <CardDescription>
              {t('settings.configureLanguageRegional')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="language">{t('actions.language')}</Label>
                <LanguageSwitcher
                  id="language"
                  variant="select"
                  onLanguageChange={handleLanguageChange}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="dateFormat">{t('settings.dateFormat')}</Label>
                <Select
                  value={settings.dateFormat}
                  onValueChange={(value: string) =>
                    setSettings({
                      ...settings,
                      dateFormat: value as UserPreferences['dateFormat'],
                    })
                  }
                >
                  <SelectTrigger id="dateFormat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATE_FORMAT_OPTIONS.map(option => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="weekStartsOn">
                  {t('settings.firstDayOfWeek', {
                    defaultValue: 'First day of week',
                  })}
                </Label>
                <Select
                  value={settings.weekStartsOn}
                  onValueChange={value =>
                    setSettings({
                      ...settings,
                      weekStartsOn: value as 'monday' | 'sunday',
                    })
                  }
                >
                  <SelectTrigger id="weekStartsOn">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monday">
                      {t('settings.monday', { defaultValue: 'Monday' })}
                    </SelectItem>
                    <SelectItem value="sunday">
                      {t('settings.sunday', { defaultValue: 'Sunday' })}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timeFormat">
                  {t('settings.timeFormat', { defaultValue: 'Time format' })}
                </Label>
                <Select
                  value={settings.timeFormat}
                  onValueChange={value =>
                    setSettings({
                      ...settings,
                      timeFormat: value as '12h' | '24h',
                    })
                  }
                >
                  <SelectTrigger id="timeFormat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="24h">
                      {t('settings.time24h', {
                        defaultValue: '24-hour (17:00)',
                      })}
                    </SelectItem>
                    <SelectItem value="12h">
                      {t('settings.time12h', {
                        defaultValue: '12-hour (5:00 PM)',
                      })}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="country">{t('settings.country')}</Label>
                <Select value={country} onValueChange={setCountry}>
                  <SelectTrigger id="country">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      {t('settings.countryNotSet')}
                    </SelectItem>
                    {countries.map(option => (
                      <SelectItem key={option.code} value={option.code}>
                        {option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {t('settings.countryHint')}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="units">
                  {t('settings.unitsOfMeasurement')}
                </Label>
                <Select
                  value={settings.units}
                  onValueChange={value =>
                    setSettings({
                      ...settings,
                      units: value as 'metric' | 'imperial',
                    })
                  }
                >
                  <SelectTrigger id="units">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="metric">
                      {t('settings.metric')}
                    </SelectItem>
                    <SelectItem value="imperial">
                      {t('settings.imperial')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Display Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              {t('settings.displayPreferences')}
            </CardTitle>
            <CardDescription>
              {t('settings.customizeAppearance')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="theme">{t('settings.theme')}</Label>
              <Select
                value={theme}
                onValueChange={value => setTheme(value as Theme)}
              >
                <SelectTrigger id="theme">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">{t('settings.light')}</SelectItem>
                  <SelectItem value="dark">{t('settings.dark')}</SelectItem>
                  <SelectItem value="system">{t('settings.system')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              {t('settings.notificationPreferences')}
            </CardTitle>
            <CardDescription>
              {t('settings.chooseNotificationMethod')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="email-notifications">
                  {t('settings.emailNotifications')}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t('settings.receiveEmailUpdates')}
                </p>
              </div>
              <Switch
                id="email-notifications"
                checked={settings.emailNotifications}
                onCheckedChange={checked =>
                  setSettings({ ...settings, emailNotifications: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="push-notifications">
                  {t('settings.pushNotifications')}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t('settings.receiveBrowserNotifications')}
                </p>
              </div>
              <Switch
                id="push-notifications"
                checked={settings.pushNotifications}
                onCheckedChange={checked =>
                  setSettings({ ...settings, pushNotifications: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="inspection-reminders">
                  {t('settings.inspectionReminders')}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t('settings.upcomingInspectionsNotify')}
                </p>
              </div>
              <Switch
                id="inspection-reminders"
                checked={settings.inspectionReminders}
                onCheckedChange={checked =>
                  setSettings({ ...settings, inspectionReminders: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="harvest-reminders">
                  {t('settings.harvestReminders')}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t('settings.harvestSchedulesNotify')}
                </p>
              </div>
              <Switch
                id="harvest-reminders"
                checked={settings.harvestReminders}
                onCheckedChange={checked =>
                  setSettings({ ...settings, harvestReminders: checked })
                }
              />
            </div>
          </CardContent>
        </Card>

        <NewsletterConsentCard />

        {/* Account Settings */}
        {localLoginEnabled && hasPassword && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                {t('settings.accountSettings')}
              </CardTitle>
              <CardDescription>
                {t('settings.manageAccountInfo')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{t('settings.password')}</p>
                  <p className="text-sm text-muted-foreground">
                    {t('settings.changePassword')}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => navigate('/account/change-password')}
                >
                  {t('settings.changePassword')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Linked accounts (SSO, Google, Facebook) */}
        {(oidcEnabled || socialProviders.length > 0) && <LinkedAccountsCard />}

        {/* Passkeys */}
        <FeedTypesCard />
        <FrameSizesCard />

        {localLoginEnabled && <PasskeysCard />}

        {/* Data */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              {t('settings.data.title')}
            </CardTitle>
            <CardDescription>{t('settings.data.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {t('settings.data.transferTitle')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('settings.data.transferDescription')}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => navigate('/settings/data-transfer')}
              >
                {t('settings.data.open')}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button
            onClick={handleSaveSettings}
            size="lg"
            className="gap-2"
            disabled={
              updatePreferences.isPending ||
              updateProfile.isPending ||
              preferences.isLoading ||
              profile.isLoading
            }
          >
            {updatePreferences.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {updatePreferences.isPending
              ? t('settings.saving')
              : t('settings.saveSettings')}
          </Button>
        </div>

        {/* Danger Zone */}
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              {t('settings.dangerZone', { defaultValue: 'Danger Zone' })}
            </CardTitle>
            <CardDescription>
              {t('settings.dangerZoneDescription', {
                defaultValue: 'Irreversible actions for your account.',
              })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {t('settings.deleteAccount', {
                    defaultValue: 'Delete account',
                  })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('settings.deleteAccountDescription', {
                    defaultValue:
                      'Permanently delete your account and all your apiaries, hives, inspections, photos, and other data. This cannot be undone. Export your data first if you want to keep a copy.',
                  })}
                </p>
              </div>
              <Button
                variant="destructive"
                className="gap-2"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                {t('settings.deleteAccount', {
                  defaultValue: 'Delete account',
                })}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <DeleteAccountDialog
        open={deleteOpen}
        onOpenChange={open => !deleteAccount.isPending && setDeleteOpen(open)}
        onConfirm={handleDeleteAccount}
        isPending={deleteAccount.isPending}
        email={user?.email ?? ''}
      />
    </div>
  );
};
