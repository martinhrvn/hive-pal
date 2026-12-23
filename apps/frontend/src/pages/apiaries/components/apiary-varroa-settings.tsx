import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  MAX_VARROA_REMINDER_DAYS,
  resolveVarroaSettings,
  type ApiaryResponse,
} from 'shared-schemas';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { NumberField } from '@/components/common/number-field';
import { useUpdateApiary } from '@/api/hooks';

// Every field is explicit here: empty (null) means the alert is off.
const varroaFormSchema = z.object({
  thresholdPercent: z.number().positive().max(100).nullable(),
  thresholdPerDay: z.number().positive().max(10000).nullable(),
  reminderDays: z.int().positive().max(MAX_VARROA_REMINDER_DAYS).nullable(),
});

type VarroaFormData = z.infer<typeof varroaFormSchema>;

interface ApiaryVarroaSettingsProps {
  apiary: ApiaryResponse;
}

/** Owner-only editor for the apiary's varroa alert thresholds and reminder. */
export function ApiaryVarroaSettings({
  apiary,
}: Readonly<ApiaryVarroaSettingsProps>) {
  const { t } = useTranslation(['apiary', 'common']);
  const { mutate: updateApiary, isPending } = useUpdateApiary();
  const form = useForm<VarroaFormData>({
    resolver: zodResolver(varroaFormSchema),
    defaultValues: resolveVarroaSettings(apiary.settings?.varroa),
  });

  useEffect(() => {
    form.reset(resolveVarroaSettings(apiary.settings?.varroa), {
      keepDirtyValues: true,
    });
  }, [apiary, form]);

  const onSubmit = (varroa: VarroaFormData) => {
    updateApiary(
      { id: apiary.id, data: { settings: { varroa } } },
      {
        onSuccess: () => {
          form.reset(varroa);
          toast.success(t('apiary:varroa.saveSuccess'));
        },
        onError: () => {
          toast.error(t('apiary:varroa.saveError'));
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('apiary:varroa.title')}</CardTitle>
        <CardDescription>{t('apiary:varroa.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-6"
            noValidate
          >
            <div className="grid items-start gap-6 md:grid-cols-3">
              <NumberField
                control={form.control}
                name="thresholdPercent"
                label={t('apiary:varroa.thresholdPercent')}
                description={t('apiary:varroa.thresholdPercentHint')}
                placeholder={t('apiary:varroa.off')}
                min={0.1}
                max={100}
                step="0.1"
                nullable
              />
              <NumberField
                control={form.control}
                name="thresholdPerDay"
                label={t('apiary:varroa.thresholdPerDay')}
                description={t('apiary:varroa.thresholdPerDayHint')}
                placeholder={t('apiary:varroa.off')}
                min={0.1}
                step="0.1"
                nullable
              />
              <NumberField
                control={form.control}
                name="reminderDays"
                label={t('apiary:varroa.reminderDays')}
                description={t('apiary:varroa.reminderDaysHint')}
                placeholder={t('apiary:varroa.off')}
                min={1}
                max={MAX_VARROA_REMINDER_DAYS}
                step="1"
                nullable
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {t('common:actions.save')}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
