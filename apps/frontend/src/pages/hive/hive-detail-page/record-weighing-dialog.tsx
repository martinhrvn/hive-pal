import { useState } from 'react';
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
import { WeightSection } from '@/pages/inspection/components/inspection-form/weight-section';
import { weightFormSchema } from '@/pages/inspection/components/inspection-form/schema';
import { useRecordManualWeights } from '@/api/hooks';
import { useUnitFormat } from '@/hooks/use-unit-format';

const weighingFormSchema = z.object({
  date: z.date(),
  weights: z.array(weightFormSchema).optional(),
});

type WeighingFormData = z.infer<typeof weighingFormSchema>;

const emptyForm = (): WeighingFormData => ({
  date: new Date(),
  weights: [],
});

interface RecordWeighingDialogProps {
  hiveId: string;
  apiaryId?: string;
  hiveBoxes?: Box[];
  /** When provided, the dialog is controlled externally (no trigger rendered) */
  open?: boolean;
  /** Called when the dialog open state changes (controlled mode) */
  onOpenChange?: (open: boolean) => void;
}

export const RecordWeighingDialog = ({
  hiveId,
  apiaryId,
  hiveBoxes = [],
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: RecordWeighingDialogProps) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const { t } = useTranslation('inspection');
  const { parseWeight } = useUnitFormat();
  const recordManualWeights = useRecordManualWeights();

  const methods = useForm<WeighingFormData>({
    resolver: zodResolver(weighingFormSchema),
    defaultValues: emptyForm(),
  });

  const setOpen = (next: boolean) => {
    if (isControlled) {
      controlledOnOpenChange?.(next);
    } else {
      setInternalOpen(next);
    }
  };

  const resetAndClose = () => {
    methods.reset(emptyForm());
    setOpen(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      methods.reset(emptyForm());
    }
    setOpen(next);
  };

  const onSubmit = methods.handleSubmit(async values => {
    if (!values.weights || values.weights.length === 0) {
      toast.error(t('form.weights.dialog.noReadings'));
      return;
    }

    const recordedAt = values.date.toISOString();
    try {
      await recordManualWeights.mutateAsync({
        hiveId,
        apiaryId,
        weights: values.weights.map(w => ({
          value: parseWeight(w.value),
          unit: 'kg',
          boxId: w.boxId ?? null,
          side: w.side ?? null,
          recordedAt,
        })),
      });
      toast.success(t('form.weights.dialog.saved'));
      resetAndClose();
    } catch {
      toast.error(t('form.weights.dialog.saveFailed'));
    }
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-muted-foreground" />
            {t('form.weights.dialog.title')}
          </DialogTitle>
          <DialogDescription>
            {t('form.weights.dialog.description')}
          </DialogDescription>
        </DialogHeader>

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

            <WeightSection hiveBoxes={hiveBoxes} />
          </form>
        </FormProvider>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={resetAndClose}
            disabled={recordManualWeights.isPending}
          >
            {t('common:actions.cancel')}
          </Button>
          <Button
            type="button"
            onClick={() => void onSubmit()}
            disabled={recordManualWeights.isPending}
          >
            {recordManualWeights.isPending
              ? t('form.weights.dialog.saving')
              : t('form.weights.dialog.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
