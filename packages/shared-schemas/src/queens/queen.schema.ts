import { z } from 'zod';
import { isoDateTime } from '../utils/datetime';
import { queenMatingTypeSchema, queenStatusSchema } from './status';

// Optional, nullable ISO date-time (offsets allowed) or a Date.
const dateInputSchema = z.union([isoDateTime(), z.date()]).nullish();

// Trait ratings are 1-5 where higher is always better
const traitRatingSchema = z.int().min(1).max(5).nullish();

export const QUEEN_TRAITS = [
  'gentleness',
  'hygiene',
  'swarmResistance',
  'honeyProduction',
] as const;

export type QueenTrait = (typeof QUEEN_TRAITS)[number];

// Base schema for creating queens
export const createQueenSchema = z.object({
  hiveId: z.uuid().optional().nullable(),
  name: z.string().optional().nullable(),
  marking: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  clipped: z.boolean().optional(),
  year: z.number().nullable(),
  source: z.string().optional().nullable(),
  status: queenStatusSchema.optional().nullable(),
  installedAt: dateInputSchema,
  replacedAt: dateInputSchema,
  cellCappedAt: dateInputSchema,
  emergedAt: dateInputSchema,
  notes: z.string().max(5000).nullish(),
  breeder: z.string().max(200).nullish(),
  line: z.string().max(200).nullish(),
  motherQueenId: z.uuid().nullish(),
  matingType: queenMatingTypeSchema.nullish(),
  matingStation: z.string().max(200).nullish(),
  matedAt: dateInputSchema,
  gentleness: traitRatingSchema,
  hygiene: traitRatingSchema,
  swarmResistance: traitRatingSchema,
  honeyProduction: traitRatingSchema,
});

// Schema for updating queens
export const updateQueenSchema = createQueenSchema.partial();

// Minimal reference to another queen (mother / daughters)
export const queenRefSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  year: z.number().nullable(),
  color: z.string().nullable(),
  status: queenStatusSchema,
});

// Schema for queen response
export const queenResponseSchema = z.object({
  id: z.uuid(),
  hiveId: z.uuid().optional().nullable(),
  name: z.string().optional().nullable(),
  hiveName: z.string().optional().nullable(),
  marking: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  clipped: z.boolean().optional(),
  year: z.number().nullable(),
  source: z.string().optional().nullable(),
  status: queenStatusSchema.nullable(),
  installedAt: z.iso.datetime().optional().nullable(),
  replacedAt: z.iso.datetime().optional().nullable(),
  cellCappedAt: z.iso.datetime().nullish(),
  emergedAt: z.iso.datetime().nullish(),
  statusChangedAt: z.iso.datetime().nullish(),
  // Apiary of the queen's current hive (null for a queen not in a hive).
  apiaryId: z.uuid().optional().nullable(),
  apiaryName: z.string().optional().nullable(),
  notes: z.string().nullish(),
  breeder: z.string().nullish(),
  line: z.string().nullish(),
  motherQueenId: z.uuid().nullish(),
  matingType: queenMatingTypeSchema.nullish(),
  matingStation: z.string().nullish(),
  matedAt: z.iso.datetime().nullish(),
  gentleness: z.number().nullish(),
  hygiene: z.number().nullish(),
  swarmResistance: z.number().nullish(),
  honeyProduction: z.number().nullish(),
});

export const activeQueenSchema = z.object({
  id: z.uuid(),
  hiveId: z.uuid().optional(),
  year: z.number().nullish(),
  marking: z.string().nullish(),
  installedAt: z.iso.datetime().optional().or(z.date()).nullable(),
  color: z.string().nullish(),
  clipped: z.boolean().optional(),
  status: queenStatusSchema.nullish(),
  source: z.string().nullish(),
});

export const queenMovementSchema = z.object({
  id: z.uuid(),
  queenId: z.uuid(),
  fromHiveId: z.uuid().nullable(),
  fromHiveName: z.string().nullable(),
  toHiveId: z.uuid().nullable(),
  toHiveName: z.string().nullable(),
  // Apiaries at the time of the move. `hidden`: the user can't access it, so
  // its name is left out.
  fromApiaryId: z.uuid().nullable(),
  fromApiaryName: z.string().nullable(),
  fromApiaryHidden: z.boolean(),
  toApiaryId: z.uuid().nullable(),
  toApiaryName: z.string().nullable(),
  toApiaryHidden: z.boolean(),
  movedAt: z.iso.datetime(),
  reason: z.string().nullable(),
  notes: z.string().nullable(),
  // Made by a split or combine: hive and date can only be changed there
  isLinked: z.boolean(),
});

export const recordQueenTransferSchema = z.object({
  toHiveId: z.uuid().nullable(),
  // A date before her latest move adds to her history without moving her now
  movedAt: z.iso.datetime().optional(),
  // When she came to her current hive, used if that was never recorded
  currentHiveSince: z.iso.datetime().optional(),
  reason: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateQueenMovementSchema = recordQueenTransferSchema
  .omit({ currentHiveSince: true })
  .partial();

export const queenDetailSchema = queenResponseSchema.extend({
  name: z.string().nullable().optional(),
  hiveName: z.string().nullable().optional(),
  movements: z.array(queenMovementSchema),
  // Only set when the mother is visible to the current user
  motherQueen: queenRefSchema.nullable(),
  daughters: z.array(queenRefSchema),
});

/**
 * A queen's stay in one hive. `installedAt` and `replacedAt` are when she came
 * and left; a queen who returned has several.
 */
export const hiveQueenStaySchema = queenResponseSchema.extend({
  stayId: z.string(),
});

export type ActiveQueen = z.infer<typeof activeQueenSchema>;

export type CreateQueen = z.infer<typeof createQueenSchema>;
export type UpdateQueen = z.infer<typeof updateQueenSchema>;
export type QueenRef = z.infer<typeof queenRefSchema>;
export type QueenResponse = z.infer<typeof queenResponseSchema>;
export type HiveQueenStay = z.infer<typeof hiveQueenStaySchema>;
export type QueenMovement = z.infer<typeof queenMovementSchema>;
export type RecordQueenTransfer = z.infer<typeof recordQueenTransferSchema>;
export type UpdateQueenMovement = z.infer<typeof updateQueenMovementSchema>;
export type QueenDetail = z.infer<typeof queenDetailSchema>;
