import { useState } from 'react';
import { Droplets, Milk, Package } from 'lucide-react';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  formatVolume,
  formatWeight,
  getMassUnit,
  getWeightUnit,
  parseWeight,
  type UnitPreference,
} from '@/utils/unit-conversion';
import { fillJars, honeyVolumeMl, usableHoneyGrams } from './honey-jar-math';

const NS = 'tools.honeyJars';

const GRAMS_PER_OUNCE = 28.3495;

/** Common jar sizes, in grams or in ounces of honey. */
const JAR_SIZES: Record<UnitPreference, readonly number[]> = {
  metric: [250, 340, 454, 500, 950, 1000],
  imperial: [8, 12, 16, 32, 80],
};
const DEFAULT_JAR: Record<UnitPreference, number> = {
  metric: 500,
  imperial: 16,
};

export function HoneyJarCalculatorPage() {
  const { t } = useTranslation('common');
  const [units, setUnits] = useToolUnits();
  const [honeyKg, setHoneyKg] = useState<number | null>(20);
  const [lossPercent, setLossPercent] = useState<number | null>(2);
  // In grams or ounces; null follows the default of the current units.
  const [pickedJar, setPickedJar] = useState<number | null>(null);
  const [customJar, setCustomJar] = useState<number | null>(null);
  const [isCustomJar, setIsCustomJar] = useState(false);

  const jarUnit = getMassUnit(units);
  const jar = isCustomJar ? customJar : (pickedJar ?? DEFAULT_JAR[units]);
  const jarGrams = (size: number) =>
    units === 'imperial' ? size * GRAMS_PER_OUNCE : size;
  const jarLabel = (size: number) => `${size} ${jarUnit}`;
  const weight = (grams: number) =>
    units === 'metric' && grams < 1000
      ? `${Math.round(grams)} g`
      : formatWeight(grams / 1000, units).label;

  const usable =
    honeyKg === null || lossPercent === null
      ? null
      : usableHoneyGrams(honeyKg * 1000, lossPercent);
  const result =
    usable === null || jar === null ? null : fillJars(usable, jarGrams(jar));

  const changeUnits = (next: UnitPreference) => {
    if (next === units) return;
    setUnits(next);
    // Jar sizes differ between the two systems, so start from the default.
    setPickedJar(null);
    setIsCustomJar(false);
    setCustomJar(null);
  };

  return (
    <ToolPage ns={NS} path="/tools/honey-jar-calculator" kind="calculator">
      <UnitsSection units={units} onChange={changeUnits} />

      <ToolSection
        icon={<Droplets className="h-5 w-5" />}
        title={t(`${NS}.honey.title`)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <ToolNumberField
            label={t(`${NS}.honey.amount`)}
            unit={getWeightUnit(units)}
            value={honeyKg === null ? null : formatWeight(honeyKg, units).value}
            onChange={value =>
              setHoneyKg(value === null ? null : parseWeight(value, units))
            }
          />
          <ToolNumberField
            max={99}
            label={t(`${NS}.honey.loss`)}
            unit="%"
            hint={t(`${NS}.honey.lossHint`)}
            value={lossPercent}
            onChange={setLossPercent}
          />
        </div>
      </ToolSection>

      <ToolSection
        icon={<Milk className="h-5 w-5" />}
        title={t(`${NS}.jar.title`)}
        description={t(`${NS}.jar.description`)}
      >
        <div className="space-y-4">
          <OptionPills label={t(`${NS}.jar.title`)}>
            {JAR_SIZES[units].map(size => (
              <Pill
                key={size}
                active={!isCustomJar && jar === size}
                onClick={() => {
                  setPickedJar(size);
                  setIsCustomJar(false);
                }}
              >
                {jarLabel(size)}
              </Pill>
            ))}
            <Pill active={isCustomJar} onClick={() => setIsCustomJar(true)}>
              {t('syrupCalculator.customSize')}
            </Pill>
          </OptionPills>
          {isCustomJar && (
            <ToolNumberField
              min={1}
              label={t(`${NS}.jar.custom`)}
              unit={jarUnit}
              value={customJar}
              onChange={setCustomJar}
            />
          )}
        </div>
      </ToolSection>

      <ToolSection
        icon={<Package className="h-5 w-5" />}
        title={t('syrupCalculator.results')}
      >
        <div className="space-y-6">
          <div aria-live="polite">
            {result && jar !== null ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <ResultTile
                  tone="amber"
                  label={t(`${NS}.result.jars`)}
                  value={String(result.jars)}
                  detail={jarLabel(jar)}
                />
                <ResultTile
                  label={t(`${NS}.result.leftover`)}
                  value={weight(result.leftoverGrams)}
                />
                <ResultTile
                  label={t(`${NS}.result.volume`)}
                  value={
                    formatVolume(honeyVolumeMl(jarGrams(jar)) / 1000, units)
                      .label
                  }
                  detail={t(`${NS}.result.volumeHint`)}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t(`${NS}.prompt`)}
              </p>
            )}
          </div>
          {usable !== null && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">
                {t(`${NS}.compare`)}
              </h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t(`${NS}.jar.title`)}</TableHead>
                    <TableHead>{t(`${NS}.result.jars`)}</TableHead>
                    <TableHead>{t(`${NS}.result.leftover`)}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {JAR_SIZES[units].map(size => {
                    const fill = fillJars(usable, jarGrams(size));
                    return (
                      <TableRow key={size}>
                        <TableCell>{jarLabel(size)}</TableCell>
                        <TableCell className="font-semibold">
                          {fill.jars}
                        </TableCell>
                        <TableCell>{weight(fill.leftoverGrams)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </ToolSection>
    </ToolPage>
  );
}
