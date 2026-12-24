import { useState } from 'react';
import { Settings2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  lotNumberPatternSchema,
  renderLotNumber,
  type LotSettings,
} from 'shared-schemas';
import { toast } from 'sonner';
import { useLotSettings, useUpdateLotSettings } from '@/api/hooks/useLots';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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

/** How lot numbers are generated, and the name shown on public lot pages. */
export const LotSettingsDialog = () => {
  const { t } = useTranslation('harvest');
  const [isOpen, setIsOpen] = useState(false);
  const { data: settings } = useLotSettings();

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={!settings}>
          <Settings2 />
          {t('lots.settings.title')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('lots.settings.title')}</DialogTitle>
          <DialogDescription>
            {t('lots.settings.description')}
          </DialogDescription>
        </DialogHeader>
        {settings && (
          <LotSettingsForm
            settings={settings}
            onClose={() => setIsOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

const isValidPattern = (pattern: string) =>
  lotNumberPatternSchema.safeParse(pattern).success;

const LotSettingsForm = ({
  settings,
  onClose,
}: {
  readonly settings: LotSettings;
  readonly onClose: () => void;
}) => {
  const { t } = useTranslation(['harvest', 'common']);
  const updateSettings = useUpdateLotSettings();
  const form = useForm({
    defaultValues: {
      numberPattern: settings.numberPattern,
      producerName: settings.producerName ?? '',
    },
  });
  const pattern = useWatch({ control: form.control, name: 'numberPattern' });

  const handleSubmit = form.handleSubmit(async values => {
    try {
      await updateSettings.mutateAsync({
        numberPattern: values.numberPattern,
        producerName: values.producerName || null,
      });
      toast.success(t('harvest:lots.settings.saved'));
      onClose();
    } catch {
      toast.error(t('harvest:lots.settings.saveFailed'));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          control={form.control}
          name="numberPattern"
          rules={{
            validate: value =>
              isValidPattern(value) ||
              t('harvest:lots.settings.invalidPattern', TOKENS),
          }}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('harvest:lots.settings.pattern')}</FormLabel>
              <FormControl>
                <Input maxLength={50} {...field} />
              </FormControl>
              <FormDescription>
                {t('harvest:lots.settings.patternHint', TOKENS)}
              </FormDescription>
              {isValidPattern(pattern) && (
                <p className="text-sm">
                  {t('harvest:lots.settings.example', {
                    number: renderLotNumber(pattern.trim(), {
                      year: new Date().getFullYear(),
                      seq: 1,
                    }),
                  })}
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="producerName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('harvest:lots.settings.producerName')}</FormLabel>
              <FormControl>
                <Input maxLength={200} {...field} />
              </FormControl>
              <FormDescription>
                {t('harvest:lots.settings.producerNameHint')}
              </FormDescription>
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" disabled={updateSettings.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
};

// Passed as values, because i18next would try to fill in {{year}} itself.
const TOKENS = { year: '{{year}}', seq: '{{seq}}' };
