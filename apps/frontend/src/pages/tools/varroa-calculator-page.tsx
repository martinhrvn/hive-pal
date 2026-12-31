import { useState } from 'react';
import { CalendarRange, ClipboardList, Gauge, Microscope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  varroaLoad,
  VARROA_TREATMENT_THRESHOLD_PER_DAY,
  VARROA_TREATMENT_THRESHOLD_PERCENT,
  DEFAULT_VARROA_SAMPLE_SIZE,
  type MiteCountMethod,
} from 'shared-schemas';
import { Pill } from '@/components/common/pill';
import {
  OptionPills,
  ResultTile,
  ToolNumberField,
  ToolPage,
  ToolSection,
} from '@/components/tool-page';
import { useLocalizedPath } from '@/hooks/use-language-navigation';
import { formatVarroaLoad, varroaMethodLabel } from '@/lib/varroa';
import { varroaLevel } from '@/lib/varroa-overview';
import { VarroaMethodGuide } from '@/pages/inspection/components/inspection-form/actions/varroa-method-guide';
import { VARROA_SEASONS } from './varroa-seasons';

const NS = 'tools.varroaCalculator';

const METHODS = [
  'ALCOHOL_WASH',
  'SUGAR_ROLL',
  'CO2',
  'NATURAL_DROP',
] as const satisfies readonly MiteCountMethod[];

/** Below this, one mite more or less changes the result a lot. */
const SMALL_SAMPLE = 200;

const LEVEL_TONE = { low: 'green', watch: 'amber', high: 'red' } as const;

export function VarroaCalculatorPage() {
  const { t } = useTranslation('common');
  const localize = useLocalizedPath();

  const [method, setMethod] = useState<(typeof METHODS)[number]>(METHODS[0]);
  const [mites, setMites] = useState<number | null>(null);
  const [sampleSize, setSampleSize] = useState<number | null>(
    DEFAULT_VARROA_SAMPLE_SIZE,
  );
  const [days, setDays] = useState<number | null>(3);
  // A percentage and mites per day are not comparable: each has its threshold.
  const [percentThreshold, setPercentThreshold] = useState<number | null>(
    VARROA_TREATMENT_THRESHOLD_PERCENT,
  );
  const [dailyThreshold, setDailyThreshold] = useState<number | null>(
    VARROA_TREATMENT_THRESHOLD_PER_DAY,
  );

  const isDrop = method === 'NATURAL_DROP';
  const threshold = isDrop ? dailyThreshold : percentThreshold;
  const load =
    mites === null ? null : varroaLoad({ method, mites, sampleSize, days });
  const level =
    load && threshold !== null ? varroaLevel(load.value, threshold) : null;

  return (
    <ToolPage ns={NS} path="/tools/varroa-calculator" kind="calculator">
      <ToolSection
        icon={<Microscope className="h-5 w-5" />}
        title={t(`${NS}.method.title`)}
        description={t(`${NS}.method.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.method.title`)}>
            {METHODS.map(id => (
              <Pill
                key={id}
                active={method === id}
                onClick={() => setMethod(id)}
              >
                {varroaMethodLabel(id, t)}
              </Pill>
            ))}
          </OptionPills>
          <VarroaMethodGuide method={method} />
        </div>
      </ToolSection>

      <ToolSection
        icon={<ClipboardList className="h-5 w-5" />}
        title={t(`${NS}.count.title`)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <ToolNumberField
            integer
            label={t('varroa.mites')}
            value={mites}
            onChange={setMites}
          />
          {isDrop ? (
            <ToolNumberField
              integer
              key="days"
              min={1}
              label={t('varroa.days')}
              value={days}
              onChange={setDays}
            />
          ) : (
            <ToolNumberField
              integer
              key="sampleSize"
              min={1}
              label={t('varroa.sampleSize')}
              hint={t('varroa.sampleSizeHint')}
              value={sampleSize}
              onChange={setSampleSize}
            />
          )}
        </div>
      </ToolSection>

      <ToolSection
        icon={<CalendarRange className="h-5 w-5" />}
        title={t(`${NS}.threshold.title`)}
        description={t(`${NS}.threshold.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.threshold.season`)}>
            {VARROA_SEASONS.map(({ id, percent, perDay }) => (
              <Pill
                key={id}
                active={threshold === (isDrop ? perDay : percent)}
                onClick={() => {
                  setPercentThreshold(percent);
                  setDailyThreshold(perDay);
                }}
              >
                {t(`${NS}.seasons.${id}`)}
              </Pill>
            ))}
          </OptionPills>
          {isDrop ? (
            <ToolNumberField
              key="dailyThreshold"
              min={0.1}
              label={t(`${NS}.threshold.label`)}
              unit={t(`${NS}.threshold.perDay`)}
              hint={t(`${NS}.threshold.dropHint`)}
              value={dailyThreshold}
              onChange={setDailyThreshold}
            />
          ) : (
            <ToolNumberField
              key="percentThreshold"
              min={0.1}
              max={100}
              label={t(`${NS}.threshold.label`)}
              unit="%"
              hint={t(`${NS}.threshold.sampleHint`)}
              value={percentThreshold}
              onChange={setPercentThreshold}
            />
          )}
        </div>
      </ToolSection>

      <ToolSection
        icon={<Gauge className="h-5 w-5" />}
        title={t('syrupCalculator.results')}
      >
        <div aria-live="polite" className="space-y-3">
          {load && level ? (
            <>
              <ResultTile
                label={varroaMethodLabel(method, t)}
                value={formatVarroaLoad(load, t)}
                detail={t(`${NS}.levels.${level}.title`)}
                tone={LEVEL_TONE[level]}
              />
              <p className="text-sm text-muted-foreground">
                {t(`${NS}.levels.${level}.text`)}
              </p>
              {!isDrop && sampleSize !== null && sampleSize < SMALL_SAMPLE && (
                <p className="text-sm text-muted-foreground">
                  {t(`${NS}.smallSample`)}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t(`${NS}.prompt`)}</p>
          )}
          <p className="text-sm text-muted-foreground">
            {t(`${NS}.guidance`)}{' '}
            <Link
              to={localize('/tools/varroa-management')}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {t(`${NS}.planLink`)}
            </Link>
          </p>
        </div>
      </ToolSection>
    </ToolPage>
  );
}
