import { lazy, Suspense } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { LotResponse } from 'shared-schemas';
import { toast } from 'sonner';
import { useSetLotPublic } from '@/api/hooks/useLots';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { downloadQrCode } from '@/lib/qr-download';

const QRCode = lazy(() => import('react-qr-code'));

const SWITCH_ID = 'lot-public';

/** The public switch (owner only) and the QR code to print on labels. */
export const LotPublicCard = ({ lot }: { readonly lot: LotResponse }) => {
  const { t } = useTranslation('harvest');
  const setPublic = useSetLotPublic(lot.id);

  if (!lot.isOwner && !lot.isPublic) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('lots.public.title')}</CardTitle>
        <CardDescription>{t('lots.public.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {lot.isOwner && (
          <div className="flex items-center gap-3">
            <Switch
              id={SWITCH_ID}
              checked={lot.isPublic}
              disabled={setPublic.isPending}
              onCheckedChange={isPublic =>
                setPublic.mutate(isPublic, {
                  onError: () => toast.error(t('lots.public.saveFailed')),
                })
              }
            />
            <Label htmlFor={SWITCH_ID}>{t('lots.public.switch')}</Label>
          </div>
        )}
        {lot.isPublic && lot.publicToken && (
          <LotQrCode number={lot.number} token={lot.publicToken} />
        )}
        {!lot.isPublic && lot.publicToken && (
          <p className="text-sm text-muted-foreground">
            {t('lots.public.offHint')}
          </p>
        )}
      </CardContent>
    </Card>
  );
};

const LotQrCode = ({
  number,
  token,
}: {
  readonly number: string;
  readonly token: string;
}) => {
  const { t } = useTranslation('harvest');
  const url = `${window.location.origin}/lot/${token}`;

  const handleDownload = async (format: 'svg' | 'png') => {
    try {
      await downloadQrCode(url, number, format);
    } catch {
      toast.error(t('lots.public.downloadFailed'));
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      {/* Always black on white, so it scans in dark mode too. */}
      <div className="shrink-0 rounded-lg border bg-white p-4">
        <Suspense fallback={<Skeleton className="size-40" />}>
          <QRCode
            value={url}
            size={160}
            role="img"
            aria-label={t('lots.public.qrLabel', { number })}
          />
        </Suspense>
      </div>
      <div className="min-w-0 space-y-3">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="block text-sm break-all underline underline-offset-4"
        >
          {url}
        </a>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => handleDownload('svg')}>
            <Download />
            {t('lots.public.downloadSvg')}
          </Button>
          <Button variant="outline" onClick={() => handleDownload('png')}>
            <Download />
            {t('lots.public.downloadPng')}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {t('lots.public.downloadHint')}
        </p>
      </div>
    </div>
  );
};
