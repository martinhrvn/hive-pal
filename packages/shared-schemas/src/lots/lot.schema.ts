import { z } from 'zod';
import { isTimeZone } from '../utils/datetime';
import { lotNumberPatternSchema } from './lot-number';

const text = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform(value => value || null)
    .nullish();

const lotFields = {
  honeyType: text(200),
  bestBefore: z.iso.date().nullish(),
  bottledAt: z.iso.date().nullish(),
  notes: text(2000),
};

const timeZone = z.string().refine(isTimeZone, 'Unknown time zone').optional();

export const createLotSchema = z.object({
  ...lotFields,
  /** Left out or blank: the next number from the owner's pattern. */
  number: text(100),
  /** Decides which year it is when a number is generated. */
  timeZone,
});

// An omitted field is left unchanged; null clears it.
export const updateLotSchema = z.object({
  ...lotFields,
  number: z.string().trim().min(1).max(100).optional(),
});

export const generateHarvestLotSchema = z.object({ timeZone });

export const setLotPublicSchema = z.object({ isPublic: z.boolean() });

export const addLotHarvestSchema = z.object({ harvestId: z.uuid() });

export const lotSettingsSchema = z.object({
  numberPattern: lotNumberPatternSchema,
  producerName: text(200),
});

const lotFieldsSchema = z.object({
  number: z.string(),
  honeyType: z.string().nullable(),
  bestBefore: z.iso.date().nullable(),
  bottledAt: z.iso.date().nullable(),
});

export const lotListItemSchema = lotFieldsSchema.extend({
  id: z.uuid(),
  /** Sum of the harvests' weights; null when none has been weighed. */
  totalWeight: z.number().nullable(),
  totalWeightUnit: z.string(),
  isPublic: z.boolean(),
  /** Only the owner may make a lot public or delete it. */
  isOwner: z.boolean(),
  harvestCount: z.number(),
});

export const publicLotHarvestSchema = z.object({
  date: z.string(),
  apiaryName: z.string(),
  moisture: z.number().nullable(),
  honeyType: z.string().nullable(),
});

export const lotHarvestSchema = publicLotHarvestSchema.extend({
  id: z.uuid(),
  apiaryId: z.uuid(),
  weight: z.number().nullable(),
  weightUnit: z.string(),
  hiveCount: z.number(),
});

export const lotResponseSchema = lotListItemSchema.extend({
  notes: z.string().nullable(),
  /** Set once the lot has been public. */
  publicToken: z.string().nullable(),
  canEdit: z.boolean(),
  /** Only the harvests from apiaries the user can open. */
  harvests: z.array(lotHarvestSchema),
});

/** What anyone with the lot's link sees. No weights, hives, notes or location. */
export const publicLotSchema = lotFieldsSchema.extend({
  producerName: z.string().nullable(),
  harvests: z.array(publicLotHarvestSchema),
});

export type CreateLot = z.infer<typeof createLotSchema>;
export type UpdateLot = z.infer<typeof updateLotSchema>;
export type GenerateHarvestLot = z.infer<typeof generateHarvestLotSchema>;
export type SetLotPublic = z.infer<typeof setLotPublicSchema>;
export type AddLotHarvest = z.infer<typeof addLotHarvestSchema>;
export type LotSettings = z.infer<typeof lotSettingsSchema>;
export type LotListItem = z.infer<typeof lotListItemSchema>;
export type LotHarvest = z.infer<typeof lotHarvestSchema>;
export type LotResponse = z.infer<typeof lotResponseSchema>;
export type PublicLot = z.infer<typeof publicLotSchema>;
