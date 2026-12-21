import { useForm, FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Scale } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Box } from 'shared-schemas';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { DatePickerPopover } from '@/components/common/date-picker-popover';
import { WeightReadingFields } from '@/pages/inspection/components/inspection-form/weight-section';
import {
  emptyWeightReading,
  weightFormSchema,
} from '@/pages/inspection/components/inspection-form/schema';
import { useRecordManualWeights } from '@/api/hooks';
import { useUnitFormat } from '@/hooks/use-unit-format';

const weighingFormSchema = z.object({
  date: z.date(),
  weights: z.array(weightFormSchema).optional(),
});

type WeighingFormData = z.infer<typeof weighingFormSchema>;

interface RecordWeighingFormProps {
  hiveId: string;
  apiaryId?: string;
  hiveBoxes: Box[];
  onDone: () => void;
}

/** The dialog's form; mounted on each opening, so it always starts fresh. */
const RecordWeighingForm = ({
  hiveId,
  apiaryId,
  hiveBoxes,
  onDone,
}: RecordWeighingFormProps) => {
  const { t } = useTranslation(['inspection', 'common']);
  const { parseWeight, getWeightUnit } = useUnitFormat();
  const recordManualWeights = useRecordManualWeights();

  const methods = useForm<WeighingFormData>({
    resolver: zodResolver(weighingFormSchema),
    defaultValues: {
      date: new Date(),
      weights: [emptyWeightReading(getWeightUnit())],
    },
  });

  const onSubmit = methods.handleSubmit(values => {
    if (recordManualWeights.isPending) return;
    if (!values.weights?.length) {
      toast.error(t('form.weights.dialog.noReadings'));
      return;
    }

    const recordedAt = values.date.toISOString();
    recordManualWeights.mutate(
      {
        hiveId,
        apiaryId,
        weights: values.weights.map(w => ({
          value: parseWeight(w.value),
          unit: 'kg',
          boxId: w.boxId ?? null,
          side: w.side ?? null,
          recordedAt,
        })),
      },
      {
        onSuccess: () => {
          toast.success(t('form.weights.dialog.saved'));
          onDone();
        },
        onError: () => toast.error(t('form.weights.dialog.saveFailed')),
      },
    );
  });

  return (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit} className="space-y-4">
        <FormField
          control={methods.control}
          name="date"
          render={({ field }) => (
            <FormItem className="max-w-xs">
              <FormLabel>{t('form.weights.dialog.date')}</FormLabel>
              <FormControl>
                <DatePickerPopover
                  date={field.value}
                  onDateChange={date => {
                    if (!date) return;
                    // Keep the time of day, so the reading sorts after
                    // earlier ones recorded on the same day.
                    const next = new Date(date);
                    next.setHours(
                      field.value.getHours(),
                      field.value.getMinutes(),
                      0,
                      0,
                    );
                    field.onChange(next);
                  }}
                  placeholder={t('form.weights.dialog.date')}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <p className="text-sm text-muted-foreground">
          {t('form.weights.description')}
        </p>
        <WeightReadingFields hiveBoxes={hiveBoxes} />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onDone}
            disabled={recordManualWeights.isPending}
          >
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" disabled={recordManualWeights.isPending}>
            {recordManualWeights.isPending
              ? t('form.weights.dialog.saving')
              : t('form.weights.dialog.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
};

interface RecordWeighingDialogProps extends Omit<
  RecordWeighingFormProps,
  'onDone'
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Records one or more hive weights without an inspection. */
export const RecordWeighingDialog = ({
  open,
  onOpenChange,
  ...formProps
}: RecordWeighingDialogProps) => {
  const { t } = useTranslation('inspection');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="size-5 text-muted-foreground" />
            {t('form.weights.dialog.title')}
          </DialogTitle>
          <DialogDescription>
            {t('form.weights.dialog.description')}
          </DialogDescription>
        </DialogHeader>
        <RecordWeighingForm {...formProps} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};
