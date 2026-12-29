import { useState } from 'react';
import { Archive, CookingPot, Snowflake } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Pill } from '@/components/common/pill';
import {
  OptionPills,
  ResultTile,
  ToolNumberField,
  ToolPage,
  ToolSection,
  UnitsSection,
  useToolUnits,
} from '@/components/tool-page';
import {
  formatVolume,
  formatWeight,
  getWeightUnit,
  parseWeight,
} from '@/utils/unit-conversion';
import type { SyrupRatio } from './syrup-math';
import {
  STORES_FRAMES,
  WINTER_CLIMATES,
  WINTER_STORES_TARGET,
  storesInFrames,
  winterFeedPlan,
  type StoresFrameId,
  type WinterClimate,
} from './winter-feed-math';

const NS = 'tools.winterFeed';

/** Thin 1:1 syrup is a spring feed, so it is not offered here. */
const RATIOS = [
  { id: '2:1', labelKey: 'syrupCalculator.thick' },
  { id: '3:2', labelKey: 'syrupCalculator.medium' },
] as const satisfies readonly { id: SyrupRatio; labelKey: string }[];

export function WinterFeedCalculatorPage() {
  const { t } = useTranslation('common');
  const [units, setUnits] = useToolUnits();
  const weightUnit = getWeightUnit(units);
  const weight = (kg: number) => formatWeight(kg, units).label;
  const toShown = (kg: number | null) =>
    kg === null ? null : formatWeight(kg, units).value;
  const toKg = (shown: number | null) =>
    shown === null ? null : parseWeight(shown, units);

  // The climate sets the target until another weight is typed in.
  const [climate, setClimate] = useState<WinterClimate | null>('moderate');
  const [customTargetKg, setCustomTargetKg] = useState<number | null>(null);
  const targetKg = climate
    ? parseWeight(WINTER_STORES_TARGET[climate][units], units)
    : customTargetKg;

  const [byFrames, setByFrames] = useState(true);
  const [frameId, setFrameId] = useState<StoresFrameId>('langstrothDeep');
  const [frames, setFrames] = useState<number | null>(4);
  const [weighedKg, setWeighedKg] = useState<number | null>(null);
  const frameStoresKg =
    frames === null ? null : storesInFrames(frameId, frames);
  const currentKg = byFrames ? frameStoresKg : weighedKg;

  const [hives, setHives] = useState<number | null>(1);
  const [ratio, setRatio] = useState<SyrupRatio>('2:1');

  const plan =
    targetKg === null || currentKg === null || hives === null
      ? null
      : winterFeedPlan({ targetKg, currentKg, hives, ratio });

  const renderResult = () => {
    if (!plan) {
      return (
        <p className="text-sm text-muted-foreground">{t(`${NS}.prompt`)}</p>
      );
    }
    if (plan.missingKg === 0) {
      return (
        <ResultTile
          tone="green"
          label={t(`${NS}.result.missing`)}
          value={weight(0)}
          detail={t(`${NS}.result.enough`)}
        />
      );
    }
    return (
      <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ResultTile
            label={t(`${NS}.result.missing`)}
            value={weight(plan.missingKg)}
          />
          <ResultTile
            tone="amber"
            label={t(`${NS}.result.sugar`)}
            value={weight(plan.sugarPerHiveKg)}
          />
          <ResultTile
            tone="blue"
            label={t(`${NS}.result.syrup`)}
            value={formatVolume(plan.perHive.syrupLiters, units).label}
            detail={ratio}
          />
        </div>
        <p className="text-sm">
          {t(`${NS}.result.recipe`, {
            hives,
            sugar: weight(plan.total.sugarGrams / 1000),
            water: formatVolume(plan.total.waterLiters, units).label,
            syrup: formatVolume(plan.total.syrupLiters, units).label,
          })}
        </p>
      </>
    );
  };

  return (
    <ToolPage ns={NS} path="/tools/winter-feed-calculator" kind="calculator">
      <UnitsSection units={units} onChange={setUnits} />

      <ToolSection
        icon={<Snowflake className="h-5 w-5" />}
        title={t(`${NS}.target.title`)}
        description={t(`${NS}.target.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.target.title`)}>
            {WINTER_CLIMATES.map(id => (
              <Pill
                key={id}
                active={climate === id}
                onClick={() => setClimate(id)}
              >
                {t(`${NS}.climates.${id}`)}
              </Pill>
            ))}
          </OptionPills>
          <ToolNumberField
            label={t(`${NS}.target.label`)}
            unit={weightUnit}
            value={toShown(targetKg)}
            onChange={value => {
              setClimate(null);
              setCustomTargetKg(toKg(value));
            }}
          />
        </div>
      </ToolSection>

      <ToolSection
        icon={<Archive className="h-5 w-5" />}
        title={t(`${NS}.stores.title`)}
        description={t(`${NS}.stores.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.stores.title`)}>
            <Pill active={byFrames} onClick={() => setByFrames(true)}>
              {t(`${NS}.stores.byFrames`)}
            </Pill>
            <Pill active={!byFrames} onClick={() => setByFrames(false)}>
              {t(`${NS}.stores.byWeight`)}
            </Pill>
          </OptionPills>
          {byFrames ? (
            <>
              <OptionPills label={t(`${NS}.stores.frameType`)}>
                {STORES_FRAMES.map(({ id, kg }) => (
                  <Pill
                    key={id}
                    active={frameId === id}
                    onClick={() => setFrameId(id)}
                  >
                    {t(`${NS}.frames.${id}`)} · {weight(kg)}
                  </Pill>
                ))}
              </OptionPills>
              <ToolNumberField
                key="frames"
                label={t(`${NS}.stores.frameCount`)}
                hint={t(`${NS}.stores.frameHint`)}
                value={frames}
                onChange={setFrames}
              />
            </>
          ) : (
            <ToolNumberField
              key="weight"
              label={t(`${NS}.stores.weight`)}
              hint={t(`${NS}.stores.weightHint`)}
              unit={weightUnit}
              value={toShown(weighedKg)}
              onChange={value => setWeighedKg(toKg(value))}
            />
          )}
        </div>
      </ToolSection>

      <ToolSection
        icon={<CookingPot className="h-5 w-5" />}
        title={t('syrupCalculator.results')}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-6">
            <ToolNumberField
              integer
              min={1}
              label={t(`${NS}.hives`)}
              value={hives}
              onChange={setHives}
            />
            <OptionPills label={t('syrupCalculator.ratio')}>
              {RATIOS.map(({ id, labelKey }) => (
                <Pill
                  key={id}
                  active={ratio === id}
                  onClick={() => setRatio(id)}
                >
                  {t(labelKey)}
                </Pill>
              ))}
            </OptionPills>
          </div>
          <div aria-live="polite" className="space-y-4">
            {renderResult()}
          </div>
        </div>
      </ToolSection>
    </ToolPage>
  );
}
