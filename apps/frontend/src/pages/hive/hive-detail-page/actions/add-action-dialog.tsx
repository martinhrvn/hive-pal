import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { ActionDateTimeField } from './action-date-time-field';
import { ActionsSection } from '@/pages/inspection/components/inspection-form/actions';
import { useCreateAction } from '@/api/hooks/useActions';
import { actionDataToCreate } from '@/api/hooks/useInspections';
import type { CreateAction, CreateStandaloneAction } from 'shared-schemas';
import { toast } from 'sonner';
import { useForm, FormProvider, Controller } from 'react-hook-form';
import {
  type ActionData,
  hasTreatmentEndingBeforeStart,
} from '@/pages/inspection/components/inspection-form/schema';

interface AddActionDialogProps {
  hiveId: string;
  /** When provided, the dialog is controlled externally (no trigger rendered) */
  open?: boolean;
  /** Called when the dialog open state changes (controlled mode) */
  onOpenChange?: (open: boolean) => void;
  /** Opens with this action type's form already showing. */
  initialActionType?: ActionData['type'];
}

interface ActionFormData {
  date: Date;
  actions: ActionData[];
}

interface AddActionFormProps {
  hiveId: string;
  initialActionType?: ActionData['type'];
  onDone: () => void;
}

/**
 * The dialog body. Mounted per opening, so closing the dialog any way (Esc,
 * the X, the overlay, Cancel) discards staged actions and a fresh "now" is
 * used next time.
 */
const AddActionForm = ({
  hiveId,
  initialActionType,
  onDone,
}: AddActionFormProps) => {
  const { t } = useTranslation(['hive', 'common', 'inspection']);
  const createAction = useCreateAction();
  const methods = useForm<ActionFormData>({
    defaultValues: { date: new Date(), actions: [] },
  });

  const save = async ({ date, actions }: ActionFormData) => {
    if (hasTreatmentEndingBeforeStart(actions, date)) {
      toast.error(
        t('inspection:form.actions.treatment_section.endBeforeStart'),
      );
      return;
    }
    const payloads = actions
      .map(actionDataToCreate)
      .filter((a): a is CreateAction => a !== null)
      .map((action): CreateStandaloneAction => ({
        ...action,
        hiveId,
        date: date.toISOString(),
      }));

    if (payloads.length === 0) {
      toast.error(t('hive:actionDialog.noActions'));
      return;
    }

    // Actions are independent records: create them in parallel, and report a
    // partial failure without discarding the ones that were saved.
    const results = await Promise.allSettled(
      payloads.map(data => createAction.mutateAsync(data)),
    );
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed === 0) {
      toast.success(
        t('hive:actionDialog.createSuccess', { count: payloads.length }),
      );
      onDone();
    } else if (failed < payloads.length) {
      toast.error(
        t('hive:actionDialog.createPartial', {
          saved: payloads.length - failed,
          total: payloads.length,
        }),
      );
      onDone();
    } else {
      toast.error(t('hive:actionDialog.createError'));
    }
  };

  const isSubmitting = methods.formState.isSubmitting;

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(save)} className="space-y-6">
        <Controller
          name="date"
          control={methods.control}
          render={({ field }) => (
            <ActionDateTimeField
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <ActionsSection
          disableBoxConfig
          hiveId={hiveId}
          date={methods.watch('date')}
          initialSelectedAction={initialActionType}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? t('hive:actionDialog.saving')
              : t('hive:actionDialog.saveActions')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
};

export const AddActionDialog = ({
  hiveId,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  initialActionType,
}: AddActionDialogProps) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled
    ? (v: boolean) => controlledOnOpenChange?.(v)
    : setInternalOpen;
  const { t } = useTranslation('hive');

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          <Button size="sm">
            <Plus />
            {t('hive:actionDialog.addTrigger')}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('hive:actionDialog.addTitle')}</DialogTitle>
        </DialogHeader>
        {open && (
          <AddActionForm
            hiveId={hiveId}
            initialActionType={initialActionType}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
