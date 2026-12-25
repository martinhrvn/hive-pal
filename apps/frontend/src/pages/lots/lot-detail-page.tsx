import { useState } from 'react';
import { isAxiosError } from 'axios';
import { ArrowLeft, Edit, Package, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { LotResponse } from 'shared-schemas';
import { toast } from 'sonner';
import { useDeleteLot, useLot, useUpdateLot } from '@/api/hooks/useLots';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useDateFormat } from '@/hooks/use-date-format';
import { formatHarvestWeight } from '@/pages/harvest/harvest-weight';
import { LotDetails } from './components/lot-details';
import { LotFormDialog } from './components/lot-form-dialog';
import { LotHarvestsCard } from './components/lot-harvests-card';
import { LotPublicCard } from './components/lot-public-card';
import { toLotInput } from './lot-form-values';

interface LotProps {
  readonly lot: LotResponse;
}

export const LotDetailPage = () => {
  const { t } = useTranslation(['harvest', 'common']);
  const { lotId = '' } = useParams<{ lotId: string }>();
  const { data: lot, isPending, error, refetch } = useLot(lotId);

  if (isPending) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (!lot) {
    const isMissing = isAxiosError(error) && error.response?.status === 404;
    return (
      <div className="p-6">
        <InlineEmptyState
          icon={<Package />}
          message={t(
            isMissing ? 'harvest:lots.notFound' : 'harvest:lots.loadOneFailed',
          )}
        >
          <div className="flex flex-wrap justify-center gap-2">
            {!isMissing && (
              <Button onClick={() => refetch()}>
                {t('common:actions.tryAgain')}
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/harvests/lots">{t('harvest:lots.back')}</Link>
            </Button>
          </div>
        </InlineEmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label={t('harvest:lots.back')}
          >
            <Link to="/harvests/lots">
              <ArrowLeft />
            </Link>
          </Button>
          <h1 className="min-w-0 text-2xl font-bold break-words">
            {t('harvest:lots.heading', { number: lot.number })}
          </h1>
        </div>
        {lot.isOwner && <DeleteLotButton lot={lot} />}
      </div>
      <LotDetailsCard lot={lot} />
      <LotHarvestsCard lot={lot} />
      <LotPublicCard lot={lot} />
    </div>
  );
};

const LotDetailsCard = ({ lot }: LotProps) => {
  const { t } = useTranslation(['harvest', 'common']);
  const { formatDate } = useDateFormat();
  const notSet = t('harvest:detail.notSet');

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('harvest:lots.details')}</CardTitle>
        {lot.canEdit && (
          <CardAction className="row-span-1 -my-1.5">
            <EditLotButton lot={lot} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <LotDetails
          items={[
            {
              label: t('harvest:traceability.honeyType'),
              value: lot.honeyType ?? notSet,
            },
            {
              label: t('harvest:lots.fields.bottledAt'),
              value: lot.bottledAt ? formatDate(lot.bottledAt) : notSet,
            },
            {
              label: t('harvest:traceability.bestBefore'),
              value: lot.bestBefore ? formatDate(lot.bestBefore) : notSet,
            },
            {
              label: t('harvest:lots.fields.weight'),
              value:
                lot.totalWeight === null
                  ? notSet
                  : formatHarvestWeight(lot.totalWeight, lot.totalWeightUnit),
            },
          ]}
        />
        {lot.notes && (
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">
              {t('harvest:lots.fields.notes')}
            </h3>
            <p className="break-words whitespace-pre-wrap">{lot.notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const EditLotButton = ({ lot }: LotProps) => {
  const { t } = useTranslation(['harvest', 'common']);
  const updateLot = useUpdateLot(lot.id);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setIsOpen(true)}>
        <Edit />
        {t('common:actions.edit')}
      </Button>
      <LotFormDialog
        open={isOpen}
        title={t('harvest:lots.edit')}
        description={t('harvest:lots.editDescription')}
        defaultValues={{
          number: lot.number,
          honeyType: lot.honeyType ?? '',
          bottledAt: lot.bottledAt ?? '',
          bestBefore: lot.bestBefore ?? '',
          notes: lot.notes ?? '',
        }}
        onSubmit={async values => {
          await updateLot.mutateAsync({
            ...toLotInput(values),
            number: values.number,
          });
        }}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
};

const DeleteLotButton = ({ lot }: LotProps) => {
  const { t } = useTranslation(['harvest', 'common']);
  const navigate = useNavigate();
  const deleteLot = useDeleteLot(lot.id);
  const [isOpen, setIsOpen] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteLot.mutateAsync();
      toast.success(t('harvest:lots.delete.done'));
      navigate('/harvests/lots');
    } catch {
      toast.error(t('harvest:lots.delete.failed'));
    }
  };

  return (
    <>
      <Button
        variant="destructive"
        size="icon"
        aria-label={t('common:actions.delete')}
        onClick={() => setIsOpen(true)}
      >
        <Trash2 />
      </Button>
      <DeleteConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        onConfirm={handleDelete}
        isPending={deleteLot.isPending}
        title={t('harvest:lots.delete.title')}
        // A token means labels with its QR code may have been printed.
        description={
          lot.publicToken
            ? `${t('harvest:lots.delete.description')} ${t('harvest:lots.delete.publicWarning')}`
            : t('harvest:lots.delete.description')
        }
      />
    </>
  );
};
