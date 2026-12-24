import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import type { PublicLot } from 'shared-schemas';
import { usePublicLot } from '@/api/hooks/useLots';
import {
  PublicPageLayout,
  PublicPageLoading,
  PublicPageMessage,
} from '@/components/share/public-page-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatHarvestWeight } from '@/pages/harvest/harvest-weight';
import { LotDetails } from './components/lot-details';

/** What someone sees after scanning the QR code on a jar. */
export const PublicLotPage = () => {
  const { t } = useTranslation('share');
  const { token = '' } = useParams<{ token: string }>();
  const { data: lot, error, refetch } = usePublicLot(token);
  const title = lot
    ? t('lot.title', { number: lot.number })
    : t('lot.pageTitle');

  return (
    <>
      <title>{t('shared.pageTitle', { title })}</title>
      <meta name="robots" content="noindex" />
      {!lot && error && (
        <PublicLotError error={error} onRetry={() => refetch()} />
      )}
      {lot && (
        <PublicPageLayout>
          <PublicLotView lot={lot} />
        </PublicPageLayout>
      )}
      {!lot && !error && <PublicPageLoading />}
    </>
  );
};

const PublicLotError = ({
  error,
  onRetry,
}: {
  readonly error: Error;
  readonly onRetry: () => void;
}) => {
  const { t } = useTranslation(['share', 'common']);
  if (isAxiosError(error) && error.response?.status === 404) {
    return (
      <PublicPageMessage
        title={t('share:lot.notFound.title')}
        description={t('share:lot.notFound.description')}
      />
    );
  }
  return (
    <PublicPageMessage
      title={t('share:lot.loadFailed.title')}
      description={t('share:lot.loadFailed.description')}
    >
      <Button onClick={onRetry}>{t('common:actions.tryAgain')}</Button>
    </PublicPageMessage>
  );
};

const PublicLotView = ({ lot }: { readonly lot: PublicLot }) => {
  const { t, i18n } = useTranslation('share');
  // Visitors have no date preference, so dates follow their language.
  const formatDate = (date: string, timeZone?: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      dateStyle: 'long',
      timeZone,
    }).format(new Date(date));
  // Calendar dates have no time; reading them in UTC keeps the day.
  const formatDay = (day: string | null) => day && formatDate(day, 'UTC');

  // Only what the beekeeper filled in.
  const recorded = (items: { label: string; value: string | null }[]) =>
    items.filter(({ value }) => value);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl break-words">
              {t('lot.title', { number: lot.number })}
            </h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LotDetails
            items={recorded([
              { label: t('lot.producer'), value: lot.producerName },
              { label: t('lot.honeyType'), value: lot.honeyType },
              { label: t('lot.bottledAt'), value: formatDay(lot.bottledAt) },
              { label: t('lot.bestBefore'), value: formatDay(lot.bestBefore) },
              {
                label: t('lot.totalWeight'),
                value:
                  lot.totalWeight === null
                    ? null
                    : formatHarvestWeight(lot.totalWeight, lot.totalWeightUnit),
              },
            ])}
          />
        </CardContent>
      </Card>

      {lot.harvests.map((harvest, index) => (
        // The list never changes, and harvests have no public id. Two from one
        // apiary on the same day can look alike, so no field is unique.
        <Card key={index}>
          <CardHeader>
            <CardTitle>
              <h2>{t('lot.harvest', { date: formatDate(harvest.date) })}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LotDetails
              items={recorded([
                {
                  label: t('shared.harvest.apiary'),
                  value: harvest.apiaryName,
                },
                { label: t('lot.honeyType'), value: harvest.honeyType },
                {
                  label: t('lot.weight'),
                  value:
                    harvest.weight === null
                      ? null
                      : formatHarvestWeight(harvest.weight, harvest.weightUnit),
                },
                {
                  label: t('lot.moisture'),
                  value:
                    harvest.moisture === null ? null : `${harvest.moisture} %`,
                },
                {
                  label: t('shared.harvest.hives'),
                  value: String(harvest.hiveCount),
                },
              ])}
            />
          </CardContent>
        </Card>
      ))}
    </>
  );
};
