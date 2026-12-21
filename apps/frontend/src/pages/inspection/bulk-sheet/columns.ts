import type { ObservationFormData } from '@/pages/inspection/components/inspection-form/schema';

export type InspectionMode = 'subjective' | 'data_driven';

type NumberObservationKey =
  | 'strength'
  | 'uncappedBrood'
  | 'cappedBrood'
  | 'honeyStores'
  | 'pollenStores'
  | 'queenCells'
  | 'eggsFrames'
  | 'uncappedBroodFrames'
  | 'cappedBroodFrames'
  | 'droneBroodFrames'
  | 'pollenFrames'
  | 'nectarFrames'
  | 'honeyFrames'
  | 'emptyFrames';

type BooleanObservationKey = 'queenSeen' | 'swarmCells' | 'supersedureCells';

/** The observation fields a sheet row can hold (all scalar). */
export type SheetObservations = Partial<
  Pick<
    ObservationFormData,
    NumberObservationKey | BooleanObservationKey | 'broodPattern'
  >
>;

export interface SheetRow {
  observations: SheetObservations;
  notes?: string;
}

interface ColumnBase {
  /** i18n key (inspection namespace) for the column header. */
  labelKey: string;
  modes: readonly InspectionMode[];
  defaultVisible: boolean;
}

export type SheetColumn =
  | (ColumnBase & {
      key: NumberObservationKey;
      kind: 'number';
      /** Upper bound per mode; undefined means unbounded. */
      max?: Partial<Record<InspectionMode, number>>;
    })
  | (ColumnBase & { key: BooleanObservationKey; kind: 'boolean' })
  | (ColumnBase & { key: 'broodPattern'; kind: 'pattern' })
  | (ColumnBase & { key: 'notes'; kind: 'text' });

export type SheetColumnKey = SheetColumn['key'];

const BOTH: readonly InspectionMode[] = ['subjective', 'data_driven'];
const SUBJECTIVE: readonly InspectionMode[] = ['subjective'];
const DATA_DRIVEN: readonly InspectionMode[] = ['data_driven'];

const rating = (
  key: NumberObservationKey,
  labelKey: string,
  defaultVisible: boolean,
): SheetColumn => ({
  key,
  kind: 'number',
  labelKey,
  modes: SUBJECTIVE,
  defaultVisible,
  max: { subjective: 10 },
});

const frames = (
  key: NumberObservationKey,
  defaultVisible: boolean,
): SheetColumn => ({
  key,
  kind: 'number',
  labelKey: `observations.frameShort.${key}`,
  modes: DATA_DRIVEN,
  defaultVisible,
});

// Order here is the column order in the sheet. Subjective apiaries rate brood
// and stores 0-10; data-driven ones count frames, mirroring the full form.
export const SHEET_COLUMNS: readonly SheetColumn[] = [
  {
    key: 'strength',
    kind: 'number',
    labelKey: 'observations.strength',
    modes: BOTH,
    defaultVisible: true,
    max: { subjective: 10 },
  },
  {
    key: 'queenSeen',
    kind: 'boolean',
    labelKey: 'observations.queenSeen',
    modes: BOTH,
    defaultVisible: true,
  },
  rating('uncappedBrood', 'observations.uncappedBrood', true),
  rating('cappedBrood', 'observations.cappedBrood', true),
  rating('honeyStores', 'observations.honeyStores', true),
  rating('pollenStores', 'observations.pollenStores', true),
  frames('eggsFrames', true),
  frames('uncappedBroodFrames', true),
  frames('cappedBroodFrames', true),
  frames('droneBroodFrames', false),
  frames('honeyFrames', true),
  frames('pollenFrames', true),
  frames('nectarFrames', false),
  frames('emptyFrames', false),
  {
    key: 'queenCells',
    kind: 'number',
    labelKey: 'observations.queenCells',
    modes: BOTH,
    defaultVisible: true,
  },
  {
    key: 'swarmCells',
    kind: 'boolean',
    labelKey: 'observations.swarmCells',
    modes: BOTH,
    defaultVisible: true,
  },
  {
    key: 'supersedureCells',
    kind: 'boolean',
    labelKey: 'observations.supersedureCells',
    modes: BOTH,
    defaultVisible: false,
  },
  {
    key: 'broodPattern',
    kind: 'pattern',
    labelKey: 'observations.broodPattern',
    modes: BOTH,
    defaultVisible: false,
  },
  {
    key: 'notes',
    kind: 'text',
    labelKey: 'fields.notes',
    modes: BOTH,
    defaultVisible: true,
  },
];

export const columnsForMode = (mode: InspectionMode): SheetColumn[] =>
  SHEET_COLUMNS.filter(column => column.modes.includes(mode));

export const defaultVisibleColumns = (mode: InspectionMode): SheetColumnKey[] =>
  columnsForMode(mode)
    .filter(column => column.defaultVisible)
    .map(column => column.key);
