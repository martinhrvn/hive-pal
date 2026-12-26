import { z } from 'zod';
import { ActionType } from './types';
import { isoDateTime } from '../utils/datetime';
import {
  boxSchema,
  boxSnapshotSchema,
  boxTypeSchema,
} from '../hives/box.schema';
import { hiveStatusSchema } from '../hives/status';
import { feedEntryUnitSchema, feedTypeIdSchema } from './feeding';
import { varroaControlMethodSchema } from './varroa';
import { miteCountMethodSchema } from '../treatments/treatment-product.schema';

// Treatment product configuration with default units and quantity requirements
export const TREATMENT_PRODUCTS = {
  OXALIC_ACID: {
    label: 'Oxalic Acid',
    defaultUnit: 'ml',
    requiresQuantity: true,
  },
  FORMIC_ACID: {
    label: 'Formic Acid',
    defaultUnit: 'ml',
    requiresQuantity: true,
  },
  THYMOL: { label: 'Thymol', defaultUnit: 'g', requiresQuantity: true },
  APIVAR: { label: 'Apivar', defaultUnit: 'pcs', requiresQuantity: true },
  APISTAN: { label: 'Apistan', defaultUnit: 'pcs', requiresQuantity: true },
  CHECKMITE_PLUS: {
    label: 'CheckMite+',
    defaultUnit: 'pcs',
    requiresQuantity: true,
  },
  HOPGUARD: { label: 'HopGuard', defaultUnit: 'pcs', requiresQuantity: true },
  API_BIOXAL: { label: 'Api-Bioxal', defaultUnit: 'g', requiresQuantity: true },
  APIGUARD: { label: 'Apiguard', defaultUnit: 'g', requiresQuantity: true },
  MAQS: { label: 'MAQS', defaultUnit: 'pcs', requiresQuantity: true },
  FUMIGATION: {
    label: 'Fumigation',
    defaultUnit: 'pcs',
    requiresQuantity: false,
  },
  OTHER: { label: 'Other', defaultUnit: 'pcs', requiresQuantity: true },
} as const;

export type TreatmentProductId = keyof typeof TREATMENT_PRODUCTS;

export const TREATMENT_UNITS = ['ml', 'g', 'pcs'] as const;
export type TreatmentUnit = (typeof TREATMENT_UNITS)[number];

// Base details schemas for specific action types
//
// Feeding carries two generations of fields:
// - legacy: feedType/amount/unit/concentration (kept required so old clients
//   and old records keep validating unchanged)
// - v2 (all optional): a feed-type reference plus density-aware amounts and
//   the derived sugar mass — see ./feeding.ts for the registry and the math.
export const feedingActionDetailsSchema = z.object({
  type: z.literal(ActionType.FEEDING),
  feedType: z.string(),
  amount: z.number().positive(),
  unit: z.string(),
  concentration: z.string().optional(),
  // v2 fields
  /** Built-in registry id or a UserFeedType id. */
  feedTypeId: feedTypeIdSchema.optional(),
  /** What the user typed, preserved for display. */
  enteredAmount: z.number().positive().optional(),
  enteredUnit: feedEntryUnitSchema.optional(),
  /** Canonical mass of the feed in grams (pre-dilution). */
  amountG: z.number().positive().optional(),
  /** g/ml used for the volume→mass conversion. */
  density: z.number().positive().optional(),
  /** % sugar by weight used for the sugar computation. */
  sugarContent: z.number().min(0).max(100).optional(),
  /** Derived sugar mass in grams, stored for stable reporting. */
  sugarG: z.number().min(0).optional(),
  /** Extra water the feed was diluted with, in ml. */
  waterAddedMl: z.number().min(0).optional(),
});

export const treatmentActionDetailsSchema = z.object({
  type: z.literal(ActionType.TREATMENT),
  product: z.string(),
  // Optional link to a catalog product (built-in or the user's custom). When
  // set, its composition + quantity/unit drive per-colony ingredient totals.
  productId: z.uuid().optional().nullable(),
  quantity: z.number().positive().optional().nullable(),
  unit: z.string(),
  /** Free-text duration of older records; new ones have an end date. */
  duration: z.string().optional(),
  /**
   * Last administration, not before the action's date. The withdrawal period is
   * counted from it.
   */
  endDate: isoDateTime().optional().nullable(),
  // Optional veterinary record fields (Regulation (EU) 2019/6, Art. 108).
  batchNumber: z.string().max(100).optional().nullable(),
  supplier: z.string().max(200).optional().nullable(),
  prescriptionNumber: z.string().max(100).optional().nullable(),
  prescribingVet: z.string().max(200).optional().nullable(),
  // Optional efficacy tracking (mite counts around the treatment).
  miteCountMethod: z
    .enum(['NATURAL_DROP', 'SUGAR_ROLL', 'ALCOHOL_WASH', 'CO2', 'OTHER'])
    .optional()
    .nullable(),
  miteCountBefore: z.number().nonnegative().optional().nullable(),
  miteCountAfter: z.number().nonnegative().optional().nullable(),
  miteSampleSize: z.int().positive().optional().nullable(),
});

export const frameActionDetailsSchema = z.object({
  type: z.literal(ActionType.FRAME),
  quantity: z.int(),
});

export const harvestActionDetailsSchema = z.object({
  type: z.literal(ActionType.HARVEST),
  amount: z.number().min(0),
  unit: z.string(),
});

export const boxConfigurationActionDetailsSchema = z.object({
  type: z.literal(ActionType.BOX_CONFIGURATION),
  boxesAdded: z.number().min(0),
  boxesRemoved: z.number().min(0),
  framesAdded: z.number().min(0),
  framesRemoved: z.number().min(0),
  totalBoxes: z.number().min(0),
  totalFrames: z.number().min(0),
  /** Per-box summary of the resulting hive configuration */
  boxes: z
    .array(
      z.object({
        type: boxTypeSchema,
        frameCount: z.int().min(0),
      }),
    )
    .optional(),
  /**
   * Input only: the hive's complete new box layout. When an inspection is
   * saved with it, the backend applies it to the hive in the same transaction
   * and recomputes the counts above from the hive's previous layout.
   */
  layout: z.array(boxSchema).optional(),
  /**
   * Response only: the hive's box layout right after this change was applied.
   * Present when the change can be undone; it can be undone while the hive's
   * boxes still match it (see sameBoxLayout).
   */
  appliedLayout: z.array(boxSnapshotSchema).optional(),
});

export const maintenanceComponentSchema = z.enum([
  'BOX',
  'BOTTOM_BOARD',
  'COVER',
]);
export const maintenanceStatusSchema = z.enum(['CLEANED', 'REPLACED']);

export const maintenanceActionDetailsSchema = z.object({
  type: z.literal(ActionType.MAINTENANCE),
  component: maintenanceComponentSchema,
  status: maintenanceStatusSchema,
});

export const noteActionDetailsSchema = z.object({
  type: z.literal(ActionType.NOTE),
  content: z.string().min(1),
});

// Status change details. `fromStatus` is optional on create — the backend fills
// it in from the hive's current status — and always present on responses.
export const statusChangeActionDetailsSchema = z.object({
  type: z.literal(ActionType.STATUS_CHANGE),
  fromStatus: hiveStatusSchema.nullish(),
  toStatus: hiveStatusSchema,
});

export const splitRoleSchema = z.enum(['SOURCE', 'NEW']);
export const queenDispositionSchema = z.enum([
  'STAYED_WITH_SOURCE', // old queen remains in the mother; daughter is queenless
  'MOVED_TO_NEW', // old queen goes to the daughter; mother is queenless
  'NEW_IS_QUEENLESS', // daughter starts queenless (mother keeps its queen)
]);

// Where the queenless side of a split gets its next queen from.
export const splitQueenSourceSchema = z.enum([
  'RAISES_OWN', // emergency cells on the moved (or remaining) brood
  'QUEEN_CELL', // a queen cell was added; recorded as a virgin queen
  'VIRGIN', // a virgin queen was introduced
  'MATED', // a mated queen was introduced
  'UNDECIDED',
]);

/**
 * Default days until the requeening check, per queen source: how long until
 * the queen should be laying (or, for a mated one, accepted and laying).
 */
export const SPLIT_FOLLOW_UP_DAYS: Record<
  z.infer<typeof splitQueenSourceSchema>,
  number
> = {
  RAISES_OWN: 24,
  QUEEN_CELL: 18,
  VIRGIN: 14,
  MATED: 7,
  UNDECIDED: 24,
};

// Colony split (Ableger) details. A split is written as a matched PAIR of SPLIT
// actions sharing a `splitId` (one on the source hive, one on the new hive).
// `splitId`/`role`/`counterpartHiveId` are set by the backend and present on
// responses; they are optional on input.
export const splitActionDetailsSchema = z.object({
  type: z.literal(ActionType.SPLIT),
  splitId: z.uuid().optional(),
  role: splitRoleSchema.optional(),
  counterpartHiveId: z.uuid().nullish(),
  framesMoved: z.int().min(0),
  queenDisposition: queenDispositionSchema,
  queenSource: splitQueenSourceSchema.nullish(),
});

export const combineRoleSchema = z.enum(['SURVIVOR', 'ABSORBED']);
// What happened to the queen that did not head the united colony.
export const otherQueenFateSchema = z.enum(['DEAD', 'REPLACED']);

// Colony combine (uniting two colonies) details. Written as a matched PAIR of
// COMBINE actions sharing a `combineId` (one on the surviving hive, one on the
// absorbed hive). All fields are set by the backend; they are optional on input
// because COMBINE actions are only created through POST /hives/:id/combine.
export const combineActionDetailsSchema = z.object({
  type: z.literal(ActionType.COMBINE),
  combineId: z.uuid().optional(),
  role: combineRoleSchema.optional(),
  counterpartHiveId: z.uuid().nullish(),
  keptQueenId: z.uuid().nullish(),
  otherQueenId: z.uuid().nullish(),
  otherQueenFate: otherQueenFateSchema.nullish(),
  boxesMoved: z.int().min(0).optional(),
});

// Varroa monitoring count outside a treatment. `mites` is the raw count:
// for NATURAL_DROP the mites on the board after `days`; for a bee sample
// (SUGAR_ROLL / ALCOHOL_WASH / CO2) the mites in `sampleSize` bees. See
// varroaLoad() for the normalised % infestation or mites/day.
export const varroaCountActionDetailsSchema = z.object({
  type: z.literal(ActionType.VARROA_COUNT),
  method: miteCountMethodSchema,
  mites: z.number().nonnegative(),
  sampleSize: z.int().positive().nullish(),
  days: z.number().positive().nullish(),
});

// Non-chemical varroa measure (biotechnical control). `frames` is the number of
// brood frames removed or trapped; `days` how long the measure lasts, e.g. how
// long the queen is caged. See VARROA_CONTROL_FIELDS for which method uses which.
export const varroaControlActionDetailsSchema = z.object({
  type: z.literal(ActionType.VARROA_CONTROL),
  method: varroaControlMethodSchema,
  frames: z.int().positive().nullish(),
  days: z.int().positive().nullish(),
});

export const otherActionDetailsSchema = z.object({
  type: z.literal(ActionType.OTHER),
});

// Combined details schema using discriminated union
export const actionDetailsSchema = z.discriminatedUnion('type', [
  feedingActionDetailsSchema,
  treatmentActionDetailsSchema,
  frameActionDetailsSchema,
  harvestActionDetailsSchema,
  boxConfigurationActionDetailsSchema,
  maintenanceActionDetailsSchema,
  noteActionDetailsSchema,
  statusChangeActionDetailsSchema,
  splitActionDetailsSchema,
  combineActionDetailsSchema,
  varroaCountActionDetailsSchema,
  varroaControlActionDetailsSchema,
  otherActionDetailsSchema,
]);

export type FeedingActionDetails = z.infer<typeof feedingActionDetailsSchema>;
export type TreatmentActionDetails = z.infer<
  typeof treatmentActionDetailsSchema
>;
export type FrameActionDetails = z.infer<typeof frameActionDetailsSchema>;
export type HarvestActionDetails = z.infer<typeof harvestActionDetailsSchema>;
export type BoxConfigurationActionDetails = z.infer<
  typeof boxConfigurationActionDetailsSchema
>;
export type MaintenanceActionDetails = z.infer<
  typeof maintenanceActionDetailsSchema
>;
export type MaintenanceComponent = z.infer<typeof maintenanceComponentSchema>;
export type MaintenanceStatus = z.infer<typeof maintenanceStatusSchema>;
export type NoteActionDetails = z.infer<typeof noteActionDetailsSchema>;
export type StatusChangeActionDetails = z.infer<
  typeof statusChangeActionDetailsSchema
>;
export type SplitRole = z.infer<typeof splitRoleSchema>;
export type QueenDisposition = z.infer<typeof queenDispositionSchema>;
export type SplitQueenSource = z.infer<typeof splitQueenSourceSchema>;
export type SplitActionDetails = z.infer<typeof splitActionDetailsSchema>;
export type CombineRole = z.infer<typeof combineRoleSchema>;
export type OtherQueenFate = z.infer<typeof otherQueenFateSchema>;
export type CombineActionDetails = z.infer<typeof combineActionDetailsSchema>;
export type VarroaCountActionDetails = z.infer<
  typeof varroaCountActionDetailsSchema
>;
export type VarroaControlActionDetails = z.infer<
  typeof varroaControlActionDetailsSchema
>;
export type OtherActionDetails = z.infer<typeof otherActionDetailsSchema>;
export type ActionDetails = z.infer<typeof actionDetailsSchema>;
