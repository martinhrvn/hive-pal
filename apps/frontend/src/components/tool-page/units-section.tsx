import { Ruler } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Pill } from '@/components/common/pill';
import type { UnitPreference } from '@/utils/unit-conversion';
import { OptionPills, ToolSection } from './tool-section';

interface UnitsSectionProps {
  readonly units: UnitPreference;
  readonly onChange: (units: UnitPreference) => void;
}

/** Metric / imperial switch. */
export function UnitsSection({ units, onChange }: UnitsSectionProps) {
  const { t } = useTranslation('common');
  const label = t('syrupCalculator.units');
  return (
    <ToolSection icon={<Ruler className="h-5 w-5" />} title={label}>
      <OptionPills label={label}>
        <Pill active={units === 'metric'} onClick={() => onChange('metric')}>
          {t('tools.shared.metric')}
        </Pill>
        <Pill
          active={units === 'imperial'}
          onClick={() => onChange('imperial')}
        >
          {t('tools.shared.imperial')}
        </Pill>
      </OptionPills>
    </ToolSection>
  );
}
