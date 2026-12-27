import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/**
 * Building blocks shared by the split and combine wizards.
 *
 * Put the wizard's state in a component inside `ColonyWizardDialog`: the dialog
 * unmounts its content on close, so every opening starts afresh.
 */
export const ColonyWizardDialog = ({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
      // Focus the dialog, not its first field: on a phone that would open the
      // keyboard over the wizard.
      onOpenAutoFocus={e => {
        e.preventDefault();
        if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
      }}
    >
      {children}
    </DialogContent>
  </Dialog>
);

interface ColonyWizardProps {
  icon: ReactNode;
  title: string;
  steps: string[];
  step: number;
  onStepChange: (step: number) => void;
  canNext: boolean;
  onCancel: () => void;
  /** Takes the place of "Next" on the last step. */
  confirmButton: ReactNode;
  children: ReactNode;
}

/** Title, step progress, the current step and the navigation buttons. */
export const ColonyWizard = ({
  icon,
  title,
  steps,
  step,
  onStepChange,
  canNext,
  onCancel,
  confirmButton,
  children,
}: ColonyWizardProps) => {
  const { t } = useTranslation('common');
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 [&>svg]:size-4 [&>svg]:shrink-0">
          {icon}
          {title}
        </DialogTitle>
      </DialogHeader>

      <ol className="flex gap-1.5">
        {steps.map((label, i) => (
          <li
            key={label}
            className="flex-1 text-center"
            aria-current={i === step ? 'step' : undefined}
          >
            <div
              className={cn(
                'mb-1.5 h-1 rounded-full transition-colors',
                i <= step ? 'bg-primary' : 'bg-muted',
              )}
            />
            <span
              className={cn(
                'text-xs',
                i === step
                  ? 'font-semibold text-foreground'
                  : 'text-muted-foreground',
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      <div className="min-h-50 py-2">{children}</div>

      <DialogFooter className="gap-2 sm:justify-between">
        {step === 0 ? (
          <Button variant="outline" onClick={onCancel}>
            {t('actions.cancel')}
          </Button>
        ) : (
          <Button variant="outline" onClick={() => onStepChange(step - 1)}>
            {t('actions.back')}
          </Button>
        )}
        {step < steps.length - 1 ? (
          <Button onClick={() => onStepChange(step + 1)} disabled={!canNext}>
            {t('actions.next')}
          </Button>
        ) : (
          confirmButton
        )}
      </DialogFooter>
    </>
  );
};

export const WizardQuestion = ({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) => (
  <div>
    <h4 className="text-sm font-medium">{title}</h4>
    {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
  </div>
);

/** A labelled form control, with an optional line of help under it. */
export const WizardField = ({
  id,
  label,
  hint,
  children,
}: {
  /** The id of the control in `children`. */
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
  </div>
);

/** Stands in for a step's controls when there is nothing to choose from. */
export const WizardNotice = ({ children }: { children: ReactNode }) => (
  <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
    {children}
  </div>
);

export const ChoiceOption = ({
  selected,
  onSelect,
  title,
  desc,
  disabled,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  desc: string;
  disabled?: boolean;
}) => (
  <button
    type="button"
    onClick={onSelect}
    disabled={disabled}
    aria-pressed={selected}
    className={cn(
      'flex w-full items-start gap-3 rounded-md border p-3 text-left transition-[color,background-color,border-color,transform]',
      'outline-hidden focus-visible:ring-2 focus-visible:ring-ring enabled:active:scale-[0.98]',
      'disabled:cursor-not-allowed disabled:opacity-60',
      selected ? 'border-primary bg-primary/5' : 'enabled:hover:bg-muted/50',
    )}
  >
    <span
      className={cn(
        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
        selected ? 'border-primary' : 'border-muted-foreground/40',
      )}
    >
      {selected ? <span className="size-2.5 rounded-full bg-primary" /> : null}
    </span>
    <span>
      <span className="block text-sm font-medium">{title}</span>
      <span className="block text-xs text-muted-foreground">{desc}</span>
    </span>
  </button>
);

/** Read-only recap for the last step; fill it with `SummaryRow`s. */
export const WizardSummary = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div className="space-y-3">
    <h4 className="text-sm font-medium">{title}</h4>
    <dl className="divide-y rounded-md border text-sm">{children}</dl>
  </div>
);

export const SummaryRow = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex justify-between gap-4 px-3.5 py-2.5">
    <dt className="min-w-0 break-words text-muted-foreground">{k}</dt>
    <dd className="max-w-2/3 shrink-0 break-words text-right font-medium">
      {v}
    </dd>
  </div>
);
