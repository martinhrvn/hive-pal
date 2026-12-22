import { useTranslation } from 'react-i18next';
import { ChevronDown, Info } from 'lucide-react';
import type { MiteCountMethod } from 'shared-schemas';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { varroaMethodLabel } from '@/lib/varroa';

/** Methods with step-by-step instructions under common:varroa.guide.<method>. */
const GUIDED_METHODS = new Set<MiteCountMethod>([
  'NATURAL_DROP',
  'SUGAR_ROLL',
  'ALCOHOL_WASH',
  'CO2',
]);

const toList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : [];

/**
 * Folded "How to do it" instructions for the selected counting method, shown
 * next to the fields so the sample size and the result make sense on the spot.
 */
export const VarroaMethodGuide = ({ method }: { method: MiteCountMethod }) => {
  const { t } = useTranslation('common');
  if (!GUIDED_METHODS.has(method)) return null;

  const steps = toList(
    t(`varroa.guide.${method}.steps`, { returnObjects: true }),
  );
  const note = t(`varroa.guide.${method}.note`, { defaultValue: '' });

  return (
    <Collapsible
      // Remount per method so switching methods starts folded again.
      key={method}
      className="rounded-md border bg-muted/30 text-sm md:col-span-2"
      data-test="varroa-method-guide"
    >
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Info className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1">
          {t('varroa.guide.title', { method: varroaMethodLabel(method, t) })}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pb-3">
        <ol className="list-decimal space-y-1 pl-5">
          {steps.map(step => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {note && <p className="mt-2 text-muted-foreground">{note}</p>}
      </CollapsibleContent>
    </Collapsible>
  );
};
