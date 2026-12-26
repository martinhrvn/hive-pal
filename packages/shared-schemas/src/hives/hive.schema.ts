import { z } from 'zod';
import { hiveStatusSchema } from './status';
import { boxSchema } from './box.schema';
import { activeQueenSchema } from '../queens';
import { alertResponseSchema } from '../alerts';
import { apiarySettingsSchema, inspectionTypeEnum } from '../apiaries';
import { seasonListSchema } from '../seasons';
import {
  otherQueenFateSchema,
  queenDispositionSchema,
  splitQueenSourceSchema,
} from '../actions/details.schema';

// Schema for hive settings
export const hiveSettingsSchema = z
  .object({
    /**
     * Seasons owned by this hive. When present they replace the apiary's
     * season template; an explicit `[]` means the hive has no seasons.
     */
    seasons: seasonListSchema.optional(),
    /** @deprecated Pre-seasons autumn feeding window; resolved as a season. */
    autumnFeeding: z
      .object({
        startMonth: z.int().min(1).max(12).default(8),
        endMonth: z.int().min(1).max(12).default(10),
        amountKg: z.number().positive().default(12),
      })
      .optional(),
    inspection: z
      .object({
        frequencyDays: z.int().positive().default(7),
        calendarEnabled: z.boolean().default(true),
      })
      .optional(),
  })
  .optional();

// Base schema for creating hives
export const createHiveSchema = z.object({
  name: z.string(),
  apiaryId: z.uuid().optional(),
  notes: z.string().optional(),
  installationDate: z.date().optional().or(z.iso.datetime().optional()),
  status: hiveStatusSchema.optional(),
  positionRow: z.int().min(0).optional(),
  positionCol: z.int().min(0).optional(),
  settings: hiveSettingsSchema,
  boxes: z.array(boxSchema).optional(),
  featurePhotoId: z.uuid().nullish(),
});

export const createHiveResponseSchema = z.object({
  id: z.uuid(),
  status: hiveStatusSchema,
});

// Schema for updating hives
// A null position takes the hive off the apiary layout grid.
export const updateHiveSchema = createHiveSchema.partial().extend({
  id: z.uuid(),
  positionRow: z.int().min(0).nullish(),
  positionCol: z.int().min(0).nullish(),
});

export const updateHiveResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  apiaryId: z.uuid().optional(),
  notes: z.string().optional(),
  installationDate: z.iso.datetime().or(z.date()).optional(),
  status: hiveStatusSchema.optional(),
  positionRow: z.int().min(0).optional(),
  positionCol: z.int().min(0).optional(),
  settings: hiveSettingsSchema,
  featurePhotoId: z.uuid().nullish(),
  featurePhotoUrl: z.string().nullish(),
  updatedAt: z.iso.datetime(),
});

export const hiveScoreSchema = z.object({
  overallScore: z.number().nullish(),
  populationScore: z.number().nullish(),
  storesScore: z.number().nullish(),
  queenScore: z.number().nullish(),

  warnings: z.array(z.string()),
  confidence: z.number(),
});
// Lightweight reference to a related hive, used for split provenance links
// (the mother a hive was split from, and the offspring split off from it).
export const hiveProvenanceRefSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: hiveStatusSchema,
});

// Schema for detailed hive response
export const hiveDetailResponseSchema = createHiveSchema.extend({
  id: z.uuid(),
  status: hiveStatusSchema,
  boxes: z.array(boxSchema),
  hiveScore: hiveScoreSchema.nullish(),
  activeQueen: activeQueenSchema.nullish(),
  lastInspectionDate: z.iso.datetime().or(z.date()).optional(),
  settings: hiveSettingsSchema,
  alerts: z.array(alertResponseSchema).default([]),
  featurePhotoUrl: z.string().nullish(),
  inspectionType: inspectionTypeEnum.optional(),
  // Apiary-level defaults (including season templates) so the detail page can
  // resolve what this hive inherits without an extra request.
  apiarySettings: apiarySettingsSchema,
  updatedAt: z.iso.datetime(),
  // Split provenance (optional origin marker, not biological lineage).
  parentHiveId: z.uuid().nullish(),
  parentHive: hiveProvenanceRefSchema.nullish(),
  offspring: z.array(hiveProvenanceRefSchema).default([]),
});

// Schema for basic hive response
export const hiveResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: hiveStatusSchema,
  apiaryId: z.uuid().optional(),
  notes: z.string().optional(),
  installationDate: z.iso.datetime().optional(),
  lastInspectionDate: z.iso.datetime().optional(),
  lastInspectionStrength: z.number().nullish(),
  lastInspectionTotalFrames: z.number().nullish(),
  lastInspectionOverallScore: z.number().nullish(),
  previousInspectionStrength: z.number().nullish(),
  lastInspectionWarnings: z.array(z.string()).default([]),
  activeQueen: activeQueenSchema.nullish(),
  positionRow: z.int().min(0).optional(),
  positionCol: z.int().min(0).optional(),
  boxes: z.array(boxSchema).optional(),
  settings: hiveSettingsSchema,
  alerts: z.array(alertResponseSchema).default([]),
  featurePhotoId: z.uuid().nullish(),
  featurePhotoUrl: z.string().nullish(),
  updatedAt: z.iso.datetime(),
});

// Schema for hive response with boxes (for apiary layout)
export const hiveWithBoxesResponseSchema = hiveResponseSchema.extend({
  boxes: z.array(boxSchema),
});

// Schema for filtering hives
export const hiveFilterSchema = z.object({
  apiaryId: z.uuid().optional(),
  status: hiveStatusSchema.optional(),
  includeInactive: z.boolean().optional(),
  includeBoxes: z.boolean().optional(),
});

export type HiveSettings = z.infer<typeof hiveSettingsSchema>;
export type CreateHive = z.infer<typeof createHiveSchema>;
export type CreateHiveResponse = z.infer<typeof createHiveResponseSchema>;
export type UpdateHive = z.infer<typeof updateHiveSchema>;
export type UpdateHiveResponse = z.infer<typeof updateHiveResponseSchema>;
export type HiveDetailResponse = z.infer<typeof hiveDetailResponseSchema>;
export type HiveProvenanceRef = z.infer<typeof hiveProvenanceRefSchema>;
export type HiveResponse = z.infer<typeof hiveResponseSchema>;
export type HiveWithBoxesResponse = z.infer<typeof hiveWithBoxesResponseSchema>;
export type HiveScore = z.infer<typeof hiveScoreSchema>;
export type HiveFilter = z.infer<typeof hiveFilterSchema>;

// ─── Colony split (Volksteilung / Ableger) ──────────────────────────────────
// Move X frames from a source hive's brood boxes into one box of a new hive. The
// old queen either stays with the source (daughter queenless) or moves to the
// new hive (source queenless). The queenless side gets a follow-up reminder and,
// when a cell or queen was added to it, a queen record.
export const splitHiveSchema = z.object({
  date: z.iso.datetime(),
  newHiveName: z.string().min(1),
  apiaryId: z.uuid().optional(), // default = source hive's apiary
  framesMoved: z
    .array(
      z.object({
        boxId: z.uuid(), // a BROOD box of the source hive
        count: z.int().min(1),
      }),
    )
    .min(1),
  // Only STAYED_WITH_SOURCE / MOVED_TO_NEW are offered in v1.
  queenDisposition: queenDispositionSchema,
  queenId: z.uuid().optional(), // optional; auto-resolved for MOVED_TO_NEW
  // How the queenless side gets its next queen.
  queenSource: splitQueenSourceSchema.optional(),
  // Details of the added queen; ignored unless queenSource adds one.
  newQueen: z
    .object({
      cellCappedAt: z.iso.datetime().optional(), // QUEEN_CELL only
      year: z.int().min(1900).max(2200).optional(), // MATED only
    })
    .optional(),
  // Days until the follow-up reminder for the queenless side; 0 for none. The
  // default depends on queenSource (SPLIT_FOLLOW_UP_DAYS).
  followUpDays: z.int().min(0).nullish(),
  notes: z.string().optional(),
});

export const splitHiveResponseSchema = z.object({
  splitId: z.uuid(),
  sourceHiveId: z.uuid(),
  newHiveId: z.uuid(),
});

export type SplitHive = z.infer<typeof splitHiveSchema>;
export type SplitHiveResponse = z.infer<typeof splitHiveResponseSchema>;

// ─── Colony combine (uniting two colonies) ──────────────────────────────────
// The hive in the URL survives; `absorbedHiveId` is archived. The kept queen is
// one of the two hives' current queens (null when neither has one recorded);
// the other queen is marked DEAD or REPLACED. Optionally the absorbed hive's
// boxes are stacked on top of the survivor.
export const combineHivesSchema = z.object({
  date: z.iso.datetime(),
  absorbedHiveId: z.uuid(),
  keptQueenId: z.uuid().nullish(),
  otherQueenFate: otherQueenFateSchema.default('DEAD'),
  moveBoxes: z.boolean().default(true),
  notes: z.string().optional(),
});

export const combineHivesResponseSchema = z.object({
  combineId: z.uuid(),
  survivorHiveId: z.uuid(),
  absorbedHiveId: z.uuid(),
});

export type CombineHives = z.infer<typeof combineHivesSchema>;
export type CombineHivesInput = z.input<typeof combineHivesSchema>;
export type CombineHivesResponse = z.infer<typeof combineHivesResponseSchema>;
