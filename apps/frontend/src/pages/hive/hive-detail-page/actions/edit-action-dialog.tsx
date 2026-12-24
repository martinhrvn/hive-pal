import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { AlertTriangle } from 'lucide-react';
import { parseISO } from 'date-fns';
import { ActionDateTimeField } from './action-date-time-field';
import { Link } from 'react-router';
import { ActionsSection } from '@/pages/inspection/components/inspection-form/actions';
import { useUpdateAction } from '@/api/hooks/useActions';
import {
  actionDataToCreate,
  actionResponseToFormData,
} from '@/api/hooks/useInspections';
import { ActionResponse, ActionType, UpdateAction } from 'shared-schemas';
import { toast } from 'sonner';
import { useForm, FormProvider, Controller } from 'react-hook-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  type ActionData,
  hasTreatmentEndingBeforeStart,
} from '@/pages/inspection/components/inspection-form/schema';

interface EditActionDialogProps {
  action: ActionResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ActionFormData {
  date: Date;
  actions: ActionData[];
  /** Only edited for splits/combines, whose details are immutable. */
  notes: string;
}

const toFormValues = (
  action: ActionResponse,
  t: TFunction,
): ActionFormData => ({
  date: parseISO(action.date),
  actions: [toEditableAction(action, t)],
  notes: action.notes ?? '',
});

interface ActionWarning {
  message: string;
  linkTo?: string;
  linkText?: string;
}

const getWarning = (
  action: ActionResponse,
  t: TFunction,
): ActionWarning | null => {
  if (action.inspectionId) {
    return {
      message: t('hive:actionDialog.warnings.inspection'),
      linkTo: `/inspections/${action.inspectionId}`,
      linkText: t('hive:actionDialog.warnings.inspectionLink'),
    };
  }
  if (action.type === ActionType.HARVEST || action.harvestId) {
    return {
      message: t('hive:actionDialog.warnings.harvest'),
      linkTo: action.harvestId ? `/harvests/${action.harvestId}` : '/harvests',
      linkText: t('hive:actionDialog.warnings.harvestLink'),
    };
  }
  if (action.type === ActionType.SPLIT) {
    return { message: t('hive:actionDialog.warnings.split') };
  }
  if (action.type === ActionType.COMBINE) {
    return { message: t('hive:actionDialog.warnings.combine') };
  }
  return null;
};

// Harvests have no form: they are edited as OTHER, prefilled with a summary.
const toEditableAction = (action: ActionResponse, t: TFunction): ActionData => {
  if (action.details.type === ActionType.HARVEST && !action.notes) {
    return {
      type: ActionType.OTHER,
      notes: t('common:timeline.actionLabel.harvested', {
        amount: action.details.amount,
        unit: action.details.unit,
      }),
    };
  }
  return actionResponseToFormData(action);
};

const toUpdate = (formAction: ActionData, date: Date): UpdateAction | null => {
  const create = actionDataToCreate(formAction);
  return create && { ...create, date: date.toISOString() };
};

/**
 * Mount with `key={action.id}`: the form is seeded from `action` once.
 */
export const EditActionDialog = ({
  action,
  open,
  onOpenChange,
}: EditActionDialogProps) => {
  const { t } = useTranslation(['hive', 'common', 'inspection']);
  const notesId = useId();
  const updateAction = useUpdateAction();
  // Splits and combines are structural paired records: only date + notes are
  // editable.
  const isSplit = action.type === ActionType.SPLIT;
  const isPaired = isSplit || action.type === ActionType.COMBINE;

  const methods = useForm<ActionFormData>({
    defaultValues: toFormValues(action, t),
  });
  const notesField = methods.register('notes');

  const handleSave = async (values: ActionFormData) => {
    const actions = values.actions || [];
    const selectedDate = values.date;

    if (isPaired) {
      // Split/combine details are immutable; only date + notes travel to the server.
      try {
        await updateAction.mutateAsync({
          actionId: action.id,
          data: {
            date: selectedDate.toISOString(),
            // '' clears the notes; undefined would leave them unchanged.
            notes: values.notes.trim(),
          },
        });
        toast.success(
          isSplit
            ? t('hive:actionDialog.splitUpdateSuccess')
            : t('hive:actionDialog.combineUpdateSuccess'),
        );
        onOpenChange(false);
      } catch {
        toast.error(t('hive:actionDialog.updateError'));
      }
      return;
    }

    if (hasTreatmentEndingBeforeStart(actions, selectedDate)) {
      toast.error(
        t('inspection:form.actions.treatment_section.endBeforeStart'),
      );
      return;
    }

    // We only edit one action at a time
    const updateData = actions[0] && toUpdate(actions[0], selectedDate);
    if (!updateData) {
      toast.error(t('hive:actionDialog.noActions'));
      return;
    }

    try {
      await updateAction.mutateAsync({
        actionId: action.id,
        data: updateData,
      });

      toast.success(t('hive:actionDialog.updateSuccess'));
      onOpenChange(false);
    } catch {
      toast.error(t('hive:actionDialog.updateError'));
    }
  };

  const warning = getWarning(action, t);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('hive:actionDialog.editTitle')}</DialogTitle>
        </DialogHeader>

        {warning && (
          <Alert className="border-warning/40 bg-warning-muted text-warning-foreground">
            <AlertTriangle className="size-4" />
            <AlertDescription className="text-warning-foreground">
              {warning.message}
              {warning.linkTo && (
                <>
                  {' '}
                  <Link
                    to={warning.linkTo}
                    className="font-medium underline hover:no-underline"
                  >
                    {warning.linkText}
                  </Link>
                </>
              )}
            </AlertDescription>
          </Alert>
        )}

        <FormProvider {...methods}>
          <form
            onSubmit={methods.handleSubmit(handleSave)}
            className="space-y-4"
          >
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
            {isPaired ? (
              <div>
                <Label htmlFor={notesId} className="mb-2">
                  {t('hive:actionDialog.notes')}
                </Label>
                <Textarea
                  id={notesId}
                  {...notesField}
                  placeholder={
                    isSplit
                      ? t('hive:actionDialog.splitNotesPlaceholder')
                      : t('hive:actionDialog.combineNotesPlaceholder')
                  }
                  rows={3}
                />
              </div>
            ) : (
              <ActionsSection
                editMode
                hiveId={action.hiveId ?? undefined}
                date={methods.watch('date')}
              />
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t('common:actions.cancel')}
              </Button>
              <Button type="submit" disabled={updateAction.isPending}>
                {updateAction.isPending
                  ? t('hive:actionDialog.saving')
                  : t('hive:actionDialog.saveChanges')}
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
};
