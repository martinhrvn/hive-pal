import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Merge } from 'lucide-react';
import type { HiveDetailResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { useCombineHives } from '@/api/hooks';
import {
  ColonyWizard,
  ColonyWizardDialog,
} from '../colony-wizard/colony-wizard';
import {
  DetailsStep,
  HivesStep,
  QueenStep,
  SummaryStep,
} from './combine-steps';
import { useCombineForm } from './use-combine-form';

interface CombineWizardProps {
  hive: HiveDetailResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CombineWizard = ({
  hive,
  open,
  onOpenChange,
}: CombineWizardProps) => (
  <ColonyWizardDialog open={open} onOpenChange={onOpenChange}>
    <CombineWizardForm hive={hive} onClose={() => onOpenChange(false)} />
  </ColonyWizardDialog>
);

const CombineWizardForm = ({
  hive,
  onClose,
}: {
  hive: HiveDetailResponse;
  onClose: () => void;
}) => {
  const { t } = useTranslation('hive');
  const navigate = useNavigate();
  const combine = useCombineHives();
  const form = useCombineForm(hive);
  const { pair } = form;
  const [step, setStep] = useState(0);

  const handleConfirm = async () => {
    if (!pair) return;
    const { survivor, absorbed } = pair;
    try {
      await combine.mutateAsync({
        id: survivor.id,
        data: form.toRequest(absorbed.id),
      });
      onClose();
      toast.success(
        t('combine.toastDone', {
          absorbed: absorbed.name,
          survivor: survivor.name,
        }),
      );
      if (survivor.id !== hive.id) navigate(`/hives/${survivor.id}`);
    } catch {
      toast.error(t('combine.toastError'));
    }
  };

  return (
    <ColonyWizard
      icon={<Merge />}
      title={`${t('combine.title')}: ${hive.name}`}
      steps={[
        t('combine.stepHives'),
        t('combine.stepQueen'),
        t('combine.stepDetails'),
        t('combine.stepConfirm'),
      ]}
      step={step}
      onStepChange={setStep}
      canNext={pair !== undefined}
      onCancel={onClose}
      confirmButton={
        <Button onClick={handleConfirm} disabled={combine.isPending || !pair}>
          <Merge />
          {combine.isPending ? t('combine.combining') : t('combine.confirm')}
        </Button>
      }
    >
      {step === 0 ? <HivesStep hive={hive} form={form} /> : null}
      {step === 1 ? <QueenStep form={form} /> : null}
      {step === 2 && pair ? <DetailsStep form={form} pair={pair} /> : null}
      {step === 3 && pair ? <SummaryStep form={form} pair={pair} /> : null}
    </ColonyWizard>
  );
};
