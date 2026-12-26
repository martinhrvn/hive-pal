import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Stepper } from '@/components/ui/stepper';
import {
  ApiaryForm,
  ApiaryFormData,
} from '@/pages/apiaries/components/apiary-form';
import { HiveForm, HiveFormData } from '@/pages/hive/components/hive-form';
import { ApiaryResponse, CreateHive, HiveStatus } from 'shared-schemas';

// Import CheckIcon for success step
import { CheckIcon, Loader2 } from 'lucide-react';
import {
  useApiaries,
  useCreateApiary,
  useCreateHive,
  useHives,
} from '@/api/hooks';
import { useApiaryStore } from '@/hooks/use-apiary';
import { trackEvent } from '@/lib/analytics';

export const UserWizardPage = () => {
  const [step, setStep] = useState<number | null>(null); // null = loading
  const [apiary, setApiary] = useState<ApiaryResponse | null>(null);
  const { t } = useTranslation('onboarding');
  const { setActiveApiaryId } = useApiaryStore();

  const steps = [
    t('steps.welcome'),
    t('steps.createApiary'),
    t('steps.addHive'),
    t('steps.complete'),
  ];

  // Fetch existing data to determine starting step
  const {
    data: apiaries,
    isLoading: apiariesLoading,
    pendingMemberships,
  } = useApiaries();
  const hasApiaries = !!apiaries && apiaries.length > 0;
  const { data: hives, isLoading: hivesLoading } = useHives(undefined, {
    enabled: hasApiaries,
  });

  const apiaryMutation = useCreateApiary();
  const hiveMutation = useCreateHive();

  // Determine initial step based on existing data
  useEffect(() => {
    if (apiariesLoading || hivesLoading) return;

    const hasApiaries = apiaries && apiaries.length > 0;
    const hasHives = hives && hives.length > 0;

    if (hasApiaries && hasHives) {
      // User has both - skip onboarding entirely
      window.location.href = '/';
      return;
    }

    // If user has pending membership requests, skip onboarding — they're waiting for approval
    if (!hasApiaries && pendingMemberships > 0) {
      window.location.href = '/';
      return;
    }

    if (hasApiaries) {
      // User has apiary but no hives - skip to hive creation
      const existingApiary = apiaries[0];
      setApiary(existingApiary);
      setActiveApiaryId(existingApiary.id);
      setStep(2);
    } else {
      // No apiaries - start from welcome
      setStep(0);
    }
  }, [
    apiaries,
    hives,
    apiariesLoading,
    hivesLoading,
    pendingMemberships,
    setActiveApiaryId,
  ]);

  const handleApiarySubmit = async (data: ApiaryFormData) => {
    try {
      const result = await apiaryMutation.mutateAsync({ ...data });
      trackEvent('Apiary Created', { onboarding: true });
      setApiary(result);
      // Set the newly created apiary as active so the x-apiary-id header is available for subsequent API calls
      setActiveApiaryId(result.id);
      setStep(2);
    } catch (error) {
      console.error('Error creating apiary:', error);
    }
  };

  const handleHiveSubmit = async (data: HiveFormData) => {
    if (!apiary) return;

    try {
      await hiveMutation.mutateAsync({
        ...data,
        status: data.status as HiveStatus,
        installationDate: data.installationDate.toISOString(),
        apiaryId: apiary.id,
      } as CreateHive);
      trackEvent('Hive Created', { onboarding: true });
      setStep(3);
    } catch (error) {
      console.error('Error creating hive:', error);
    }
  };

  const handleStart = () => {
    setStep(1);
  };

  const handleFinish = () => {
    window.location.href = '/';
  };

  // Show loading state while determining initial step
  if (step === null) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center bg-slate-50 mt-10 p-4">
        <Card className="w-full max-w-3xl">
          <CardContent className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen flex items-center justify-center bg-slate-50 mt-10 p-4">
      <Card className="w-full max-w-3xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{t('title')}</CardTitle>
          <CardDescription>{t('subtitle')}</CardDescription>
          <div className="mt-6">
            <Stepper steps={steps} currentStep={step} />
          </div>
        </CardHeader>

        <CardContent>
          {step === 0 && (
            <div className="text-center py-8">
              <div className="flex justify-center mb-6">
                <img
                  src="/hive-pal-logo.png"
                  className="w-24"
                  alt={t('welcome.logoAlt')}
                />
              </div>
              <h3 className="text-xl font-semibold mb-4">
                {t('welcome.title')}
              </h3>
              <p className="mb-6 text-muted-foreground max-w-lg mx-auto">
                {t('welcome.description')}
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="py-4">
              <h3 className="text-xl font-semibold mb-4">
                {t('apiary.title')}
              </h3>
              <p className="mb-6 text-muted-foreground">
                {t('apiary.description')}
              </p>
              <ApiaryForm
                onSubmit={handleApiarySubmit}
                isLoading={apiaryMutation.isPending}
              />
            </div>
          )}

          {step === 2 && apiary && (
            <div className="py-4">
              <h3 className="text-xl font-semibold mb-4">{t('hive.title')}</h3>
              <p className="mb-6 text-muted-foreground">
                {t('hive.description', { apiaryName: apiary.name })}
              </p>
              <HiveForm
                onSubmit={handleHiveSubmit}
                isLoading={hiveMutation.isPending}
              />
            </div>
          )}

          {step === 3 && (
            <div className="text-center py-8">
              <div className="flex justify-center mb-6">
                <div className="h-24 w-24 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckIcon className="h-12 w-12 text-green-600" />
                </div>
              </div>
              <h3 className="text-xl font-semibold mb-4">
                {t('complete.title')}
              </h3>
              <p className="mb-6 text-muted-foreground max-w-lg mx-auto">
                {t('complete.description')}
              </p>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex justify-between">
          {step === 0 && (
            <div className="w-full">
              <Button
                onClick={handleStart}
                className="w-full"
                data-umami-event="Onboarding Start"
              >
                {t('welcome.action')}
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="w-full flex justify-end">
              <Button
                variant="outline"
                onClick={() => setStep(3)}
                data-umami-event="Onboarding Skip Hive"
              >
                {t('hive.skip')}
              </Button>
            </div>
          )}

          {step === 3 && (
            <div className="w-full">
              <Button
                onClick={handleFinish}
                className="w-full"
                data-umami-event="Onboarding Complete"
              >
                {t('complete.action')}
              </Button>
            </div>
          )}
        </CardFooter>
      </Card>
    </div>
  );
};
