import { z } from 'zod';
import {
  createInspectionSchema,
  ActionType,
  HiveStatus,
  feedEntryUnitSchema,
  observationBaseSchema,
  measurementSideSchema,
  miteCountMethodSchema,
  varroaControlMethodSchema,
  endsBeforeStart,
} from 'shared-schemas';
import type { Box } from 'shared-schemas';

// A weight reading as edited in the form. `value` is held in the user's
// preferred display unit (kg/lb); it is converted to canonical kg when the
// inspection payload is built (see useUpsertInspection). No zod default here so
// the form's input and output types stay identical.
export const weightFormSchema = z.object({
  id: z.uuid().optional(),
  value: z.number().nonnegative(),
  unit: z.string().optional(),
  boxId: z.uuid().nullable().optional(),
  side: measurementSideSchema.nullable().optional(),
  recordedAt: z.iso.datetime().optional(),
});

export type WeightFormData = z.infer<typeof weightFormSchema>;

/** A new, blank weight reading row in the user's display unit. */
export const emptyWeightReading = (unit: string): WeightFormData => ({
  value: 0,
  unit,
  boxId: null,
  side: null,
});

// Frontend-specific modifications for the form
// We use date object instead of datetime string.
// Keep the schema's input and output types identical (no transforms/defaults)
// so `useForm<InspectionFormData>` resolves to a single field-values type — the
// form always supplies a `Date` and an explicit `isAllDay` via defaultValues.
const inspectionFormSchema = createInspectionSchema
  .omit({ date: true })
  .extend({
    date: z.date(),
    isAllDay: z.boolean(),
  });

// Action schema modifications for the frontend
// Feeding action (v2 fields optional — see shared-schemas actions/feeding.ts)
export const feedingActionSchema = z.object({
  type: z.literal(ActionType.FEEDING),
  feedType: z.string().min(1),
  quantity: z.number(),
  unit: z.string(),
  concentration: z.string().optional(),
  notes: z.string().optional(),
  feedTypeId: z.string().optional(),
  enteredAmount: z.number().optional(),
  enteredUnit: feedEntryUnitSchema.optional(),
  amountG: z.number().optional(),
  density: z.number().optional(),
  sugarContent: z.number().optional(),
  sugarG: z.number().optional(),
  waterAddedMl: z.number().optional(),
});

// Treatment action
export const treatmentActionSchema = z.object({
  type: z.literal(ActionType.TREATMENT),
  treatmentType: z.string(),
  productId: z.string().nullish(),
  amount: z.number().nullable(),
  unit: z.string(),
  notes: z.string().optional(),
  duration: z.string().nullish(),
  endDate: z.string().nullish(),
  batchNumber: z.string().nullish(),
  supplier: z.string().nullish(),
  prescriptionNumber: z.string().nullish(),
  prescribingVet: z.string().nullish(),
  miteCountMethod: z.string().nullish(),
  miteCountBefore: z.number().nullish(),
  miteCountAfter: z.number().nullish(),
  miteSampleSize: z.number().nullish(),
});

// Frames action
export const framesActionSchema = z.object({
  type: z.literal(ActionType.FRAME),
  frames: z.number(),
  notes: z.string().optional(),
});

// Note action
export const noteActionSchema = z.object({
  type: z.literal(ActionType.NOTE),
  notes: z.string(),
});

// Maintenance action
export const maintenanceActionSchema = z.object({
  type: z.literal(ActionType.MAINTENANCE),
  component: z.string().min(1),
  status: z.string().min(1),
  notes: z.string().optional(),
});

// Status change action
export const statusChangeActionSchema = z.object({
  type: z.literal(ActionType.STATUS_CHANGE),
  toStatus: z.enum(HiveStatus),
  notes: z.string().optional(),
});

// Varroa count (mite monitoring outside a treatment). Same shape as the API
// details; see varroaLoad() in shared-schemas for the normalised load.
export const varroaCountActionSchema = z.object({
  type: z.literal(ActionType.VARROA_COUNT),
  method: miteCountMethodSchema,
  mites: z.number().nonnegative(),
  sampleSize: z.number().nullish(),
  days: z.number().nullish(),
  notes: z.string().optional(),
});

// Non-chemical varroa measure. Same shape as the API details.
export const varroaControlActionSchema = z.object({
  type: z.literal(ActionType.VARROA_CONTROL),
  method: varroaControlMethodSchema,
  frames: z.number().nullish(),
  days: z.number().nullish(),
  notes: z.string().optional(),
});

// Other action
export const otherActionSchema = z.object({
  type: z.literal(ActionType.OTHER),
  notes: z.string(),
});

// Box configuration action
export const boxConfigurationActionSchema = z.object({
  type: z.literal(ActionType.BOX_CONFIGURATION),
  boxesAdded: z.number().min(0),
  boxesRemoved: z.number().min(0),
  framesAdded: z.number().min(0),
  framesRemoved: z.number().min(0),
  totalBoxes: z.number().min(0),
  totalFrames: z.number().min(0),
  boxesSummary: z
    .array(
      z.object({
        type: z.string(),
        frameCount: z.int().min(0),
      }),
    )
    .optional(),
  // Local-only: carry the updated boxes so the form can re-derive totalFrames
  updatedBoxes: z.custom<Box[]>().optional(),
});

// Combined action schema
export const actionSchema = z.discriminatedUnion('type', [
  feedingActionSchema,
  treatmentActionSchema,
  framesActionSchema,
  maintenanceActionSchema,
  noteActionSchema,
  statusChangeActionSchema,
  varroaCountActionSchema,
  varroaControlActionSchema,
  otherActionSchema,
  boxConfigurationActionSchema,
]);

// Score override schema for the form
export const scoreFormSchema = z.object({
  overallScore: z.number().min(0).max(10).nullable().optional(),
  populationScore: z.number().min(0).max(10).nullable().optional(),
  storesScore: z.number().min(0).max(10).nullable().optional(),
  queenScore: z.number().min(0).max(10).nullable().optional(),
});

// Schema used when the apiary is in subjective mode — strength is capped at 10
// (in data-driven mode strength is a frame count with no upper bound).
export const subjectiveInspectionSchema = inspectionFormSchema.extend({
  actions: z.array(actionSchema).optional(),
  score: scoreFormSchema.optional(),
  weights: z.array(weightFormSchema).optional(),
  observations: observationBaseSchema
    .extend({
      strength: z.int().min(0).max(10).nullish(),
    })
    .optional(),
});

// Final inspection schema
export const inspectionSchema = inspectionFormSchema.extend({
  actions: z.array(actionSchema).optional(),
  score: scoreFormSchema.optional(),
  weights: z.array(weightFormSchema).optional(),
});

export type ObservationFormData = z.infer<typeof observationBaseSchema>;
export type FeedingActionData = z.infer<typeof feedingActionSchema>;
export type TreatmentActionData = z.infer<typeof treatmentActionSchema>;
export type FramesActionData = z.infer<typeof framesActionSchema>;
export type MaintenanceActionData = z.infer<typeof maintenanceActionSchema>;
export type NoteActionData = z.infer<typeof noteActionSchema>;
export type StatusChangeActionData = z.infer<typeof statusChangeActionSchema>;
export type VarroaCountActionData = z.infer<typeof varroaCountActionSchema>;
export type VarroaControlActionData = z.infer<typeof varroaControlActionSchema>;
export type BoxConfigurationActionData = z.infer<
  typeof boxConfigurationActionSchema
>;
export type ActionData = z.infer<typeof actionSchema>;

/** Whether a treatment among the actions ends before the date they start on. */
export const hasTreatmentEndingBeforeStart = (
  actions: ActionData[] | undefined,
  date: Date,
): boolean =>
  actions?.some(
    action =>
      action.type === ActionType.TREATMENT &&
      endsBeforeStart({ date, endDate: action.endDate }),
  ) ?? false;

export type InspectionFormData = z.infer<typeof inspectionSchema>;
