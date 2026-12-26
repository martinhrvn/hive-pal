import { ImagePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ApiaryResponse } from 'shared-schemas';
import { useHives } from '@/api/hooks';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiaryMap } from './apiary-map';
import { CalendarSubscriptionCard } from './calendar-subscription-card';

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-wrap gap-x-1">
    <dt className="font-medium">{label}:</dt>
    <dd>{children}</dd>
  </div>
);

/** The apiary page's Overview tab. */
export const ApiaryOverview = ({ apiary }: { apiary: ApiaryResponse }) => {
  const { t } = useTranslation(['apiary', 'common', 'hive']);
  const { data: hives } = useHives({ apiaryId: apiary.id });
  const { latitude, longitude } = apiary;
  const isLocated = latitude != null && longitude != null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden pt-0">
          {apiary.featurePhotoUrl ? (
            <img
              src={apiary.featurePhotoUrl}
              alt={t('common:photo.featureAlt', { name: apiary.name })}
              className="h-40 w-full object-cover"
            />
          ) : (
            <div className="flex h-24 w-full items-center justify-center bg-muted/50">
              <ImagePlus className="size-8 text-muted-foreground/30" />
            </div>
          )}
          <CardHeader>
            <CardTitle>{t('apiary:detail.apiaryInformation')}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2">
              <Field label={t('apiary:fields.name')}>{apiary.name}</Field>
              <Field label={t('apiary:fields.location')}>
                {apiary.location || t('apiary:fields.notSpecified')}
              </Field>
              <Field label={t('apiary:fields.coordinates')}>
                {isLocated
                  ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
                  : t('apiary:fields.notSpecified')}
              </Field>
              <Field label={t('hive:plural')}>{hives?.length ?? '–'}</Field>
            </dl>
          </CardContent>
        </Card>

        {isLocated && <ApiaryMap latitude={latitude} longitude={longitude} />}
      </div>

      <CalendarSubscriptionCard apiaryId={apiary.id} />
    </div>
  );
};
