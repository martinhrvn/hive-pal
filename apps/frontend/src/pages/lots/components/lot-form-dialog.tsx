import { isAxiosError } from 'axios';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { LotFormValues } from '../lot-form-values';

interface LotFormProps {
  readonly defaultValues: LotFormValues;
  /** A new lot can leave the number out to get the next one. */
  readonly isNumberOptional?: boolean;
  readonly onSubmit: (values: LotFormValues) => Promise<void>;
  readonly onClose: () => void;
}

/** Create or edit a lot. The form starts fresh each time the dialog opens. */
export const LotFormDialog = ({
  open,
  title,
  description,
  onClose,
  ...form
}: LotFormProps & {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
}) => (
  <Dialog open={open} onOpenChange={isOpen => !isOpen && onClose()}>
    <DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <LotForm {...form} onClose={onClose} />
    </DialogContent>
  </Dialog>
);

const LotForm = ({
  defaultValues,
  isNumberOptional = false,
  onSubmit,
  onClose,
}: LotFormProps) => {
  const { t } = useTranslation(['harvest', 'common']);
  const form = useForm({ defaultValues });

  const handleSubmit = form.handleSubmit(async values => {
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 409) {
        form.setError('number', {
          message: t('harvest:lots.form.numberTaken'),
        });
      } else {
        toast.error(t('harvest:lots.form.saveFailed'));
      }
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="number"
            rules={{
              validate: value =>
                isNumberOptional ||
                value.trim() !== '' ||
                t('harvest:lots.form.numberRequired'),
            }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('harvest:lots.fields.number')}</FormLabel>
                <FormControl>
                  <Input maxLength={100} {...field} />
                </FormControl>
                {isNumberOptional && (
                  <FormDescription>
                    {t('harvest:lots.form.numberHint')}
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="honeyType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('harvest:traceability.honeyType')}</FormLabel>
                <FormControl>
                  <Input
                    maxLength={200}
                    placeholder={t('harvest:traceability.honeyTypePlaceholder')}
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="bottledAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('harvest:lots.fields.bottledAt')}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="bestBefore"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('harvest:traceability.bestBefore')}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('harvest:lots.fields.notes')}</FormLabel>
              <FormControl>
                <Textarea maxLength={2000} {...field} />
              </FormControl>
              <FormDescription>
                {t('harvest:lots.form.notesHint')}
              </FormDescription>
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
};
