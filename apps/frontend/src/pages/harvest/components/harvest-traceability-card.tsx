import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Edit } from 'lucide-react';
import type { HarvestResponse } from 'shared-schemas';
import { toast } from 'sonner';
import { useUpdateHarvestTraceability } from '@/api/hooks/useHarvests';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useDateFormat } from '@/hooks/use-date-format';

interface HarvestTraceabilityProps {
  readonly harvest: HarvestResponse;
}

/** Lot, moisture, honey type and best-before; also editable once completed. */
export const HarvestTraceabilityCard = ({
  harvest,
  canEdit,
}: HarvestTraceabilityProps & { readonly canEdit: boolean }) => {
  const { t } = useTranslation(['harvest', 'common']);
  const [isEditing, setIsEditing] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('harvest:traceability.title')}</CardTitle>
        {canEdit && !isEditing && (
          <CardAction className="row-span-1 -my-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <Edit />
              {t('common:actions.edit')}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <TraceabilityForm
            harvest={harvest}
            onClose={() => setIsEditing(false)}
          />
        ) : (
          <TraceabilityDetails harvest={harvest} />
        )}
      </CardContent>
    </Card>
  );
};

const TraceabilityDetails = ({ harvest }: HarvestTraceabilityProps) => {
  const { t } = useTranslation('harvest');
  const { formatDate } = useDateFormat();
  const { lotNumber, moisture, honeyType, bestBefore } = harvest;
  const details = [
    { label: t('traceability.lotNumber'), value: lotNumber },
    { label: t('traceability.moisture'), value: moisture },
    { label: t('traceability.honeyType'), value: honeyType },
    {
      label: t('traceability.bestBefore'),
      value: bestBefore ? formatDate(bestBefore) : undefined,
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-4">
      {details.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
          <dd className="font-medium break-words">
            {value ?? t('detail.notSet')}
          </dd>
        </div>
      ))}
    </dl>
  );
};

/** Null when blank, NaN when not a number. Accepts a decimal comma. */
const parseMoisture = (value: string) =>
  value.trim() === '' ? null : Number(value.replace(',', '.'));

const isValidMoisture = (value: string) => {
  const moisture = parseMoisture(value);
  return moisture === null || (moisture >= 0 && moisture <= 100);
};

const TraceabilityForm = ({
  harvest,
  onClose,
}: HarvestTraceabilityProps & { readonly onClose: () => void }) => {
  const { t } = useTranslation(['harvest', 'common']);
  const updateTraceability = useUpdateHarvestTraceability();
  const form = useForm({
    defaultValues: {
      lotNumber: harvest.lotNumber ?? '',
      moisture: harvest.moisture?.toString() ?? '',
      honeyType: harvest.honeyType ?? '',
      bestBefore: harvest.bestBefore ?? '',
    },
  });

  const handleSubmit = form.handleSubmit(async values => {
    try {
      await updateTraceability.mutateAsync({
        harvestId: harvest.id,
        data: {
          lotNumber: values.lotNumber || null,
          moisture: parseMoisture(values.moisture),
          honeyType: values.honeyType || null,
          bestBefore: values.bestBefore || null,
        },
      });
      toast.success(t('harvest:traceability.saved'));
      onClose();
    } catch {
      toast.error(t('harvest:traceability.saveFailed'));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="lotNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('harvest:traceability.lotNumber')}</FormLabel>
                <FormControl>
                  <Input maxLength={100} {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="moisture"
            rules={{
              validate: value =>
                isValidMoisture(value) ||
                t('harvest:traceability.invalidMoisture'),
            }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('harvest:traceability.moisture')}</FormLabel>
                <FormControl>
                  <Input inputMode="decimal" {...field} />
                </FormControl>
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
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={updateTraceability.isPending}
          >
            {t('common:actions.save')}
          </Button>
        </div>
      </form>
    </Form>
  );
};
