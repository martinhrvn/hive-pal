import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Split } from 'lucide-react';
import type { HiveDetailResponse } from 'shared-schemas';
import { Button } from '@/components/ui/button';
import { useApiaries, useSplitHive, useUndoSplit } from '@/api/hooks';
import {
  ColonyWizard,
  ColonyWizardDialog,
} from '../colony-wizard/colony-wizard';
import { DetailsStep, HivesStep, QueenStep, SummaryStep } from './split-steps';
import { useSplitForm } from './use-split-form';

interface SplitWizardProps {
  hive: HiveDetailResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SplitWizard = ({ hive, open, onOpenChange }: SplitWizardProps) => (
  <ColonyWizardDialog open={open} onOpenChange={onOpenChange}>
    <SplitWizardForm hive={hive} onClose={() => onOpenChange(false)} />
  </ColonyWizardDialog>
);

const SplitWizardForm = ({
  hive,
  onClose,
}: {
  hive: HiveDetailResponse;
  onClose: () => void;
}) => {
  const { t } = useTranslation('hive');
  const split = useSplitHive();
  const undo = useUndoSplit();
  const { data: apiaries = [] } = useApiaries();
  const form = useSplitForm(hive);
  const [step, setStep] = useState(0);

  const handleUndo = async (splitId: string) => {
    try {
      await undo.mutateAsync({ hiveId: hive.id, splitId });
      toast.success(t('split.toastUndone'));
    } catch {
      toast.error(t('split.toastUndoError'));
    }
  };

  const handleConfirm = async () => {
    try {
      const { splitId } = await split.mutateAsync({
        id: hive.id,
        data: form.toRequest(),
      });
      onClose();
      toast.success(t('split.toastDone', { name: form.newHiveName }), {
        action: {
          label: t('split.undo'),
          onClick: () => void handleUndo(splitId),
        },
      });
    } catch {
      toast.error(t('split.toastError'));
    }
  };

  return (
    <ColonyWizard
      title={
        <>
          <Split className="h-4 w-4" /> {t('split.titlePrefix')} — {hive.name}
        </>
      }
      steps={[
        t('split.stepHives'),
        t('split.stepQueen'),
        t('split.stepDetails'),
        t('split.stepConfirm'),
      ]}
      step={step}
      onStepChange={setStep}
      canNext={form.stepValid[step] ?? true}
      onCancel={onClose}
      confirmButton={
        <Button onClick={handleConfirm} disabled={split.isPending}>
          <Split className="mr-1.5 h-4 w-4" />
          {split.isPending ? t('split.splitting') : t('split.titlePrefix')}
        </Button>
      }
    >
      {step === 0 && <HivesStep hive={hive} form={form} apiaries={apiaries} />}
      {step === 1 && <QueenStep hive={hive} form={form} />}
      {step === 2 && <DetailsStep form={form} />}
      {step === 3 && (
        <SummaryStep hive={hive} form={form} apiaries={apiaries} />
      )}
    </ColonyWizard>
  );
};
