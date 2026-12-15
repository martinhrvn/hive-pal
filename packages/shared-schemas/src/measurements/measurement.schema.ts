import { z } from 'zod';
import { isoDateTime } from '../utils/datetime';

export const metricNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9_]+$/, 'metric must be lowercase snake_case');

/** Canonical metric name under which manual hive weights are stored. */
export const WEIGHT_METRIC = 'weight';

/**
 * Side of the hive where the scale was applied for a manual weight reading.
 * FRONT is the entrance (Flugloch) side. A null side means a whole-hive
 * weighing rather than a one-sided reading.
 */
export const measurementSideSchema = z.enum(['FRONT', 'BACK', 'LEFT', 'RIGHT']);

export type MeasurementSide = z.infer<typeof measurementSideSchema>;

export const measurementInputSchema = z.object({
  metric: metricNameSchema,
  value: z.number().finite(),
  unit: z.string().max(16).optional(),
  recordedAt: z.iso.datetime().optional(),
  source: z.string().max(128).optional(),
  // Optional position within the hive (see measurementSideSchema / boxId docs).
  boxId: z.uuid().nullish(),
  side: measurementSideSchema.nullish(),
});

export type MeasurementInput = z.infer<typeof measurementInputSchema>;

export const createMeasurementBatchSchema = z.object({
  measurements: z.array(measurementInputSchema).min(1).max(500),
});

export type CreateMeasurementBatch = z.infer<
  typeof createMeasurementBatchSchema
>;

export const createMeasurementBatchResponseSchema = z.object({
  inserted: z.int().nonnegative(),
});

export type CreateMeasurementBatchResponse = z.infer<
  typeof createMeasurementBatchResponseSchema
>;

export const measurementResponseSchema = z.object({
  id: z.uuid(),
  hiveId: z.uuid(),
  metric: z.string(),
  value: z.number(),
  unit: z.string().nullable(),
  recordedAt: z.iso.datetime(),
  source: z.string().nullable(),
  createdAt: z.iso.datetime(),
  boxId: z.uuid().nullable(),
  side: measurementSideSchema.nullable(),
  inspectionId: z.uuid().nullable(),
});

export type MeasurementResponse = z.infer<typeof measurementResponseSchema>;

export const measurementFilterSchema = z.object({
  metric: metricNameSchema.optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  limit: z.coerce.number().int().positive().max(5000).optional(),
});

export type MeasurementFilter = z.infer<typeof measurementFilterSchema>;

export const latestMeasurementEntrySchema = z.object({
  value: z.number(),
  unit: z.string().nullable(),
  recordedAt: z.iso.datetime(),
  source: z.string().nullable(),
  boxId: z.uuid().nullable(),
  side: measurementSideSchema.nullable(),
});

export type LatestMeasurementEntry = z.infer<
  typeof latestMeasurementEntrySchema
>;

export const latestMeasurementsResponseSchema = z.record(
  z.string(),
  latestMeasurementEntrySchema,
);

export type LatestMeasurementsResponse = z.infer<
  typeof latestMeasurementsResponseSchema
>;

/**
 * A single manual weight reading captured during an inspection. The value is
 * stored canonically in kilograms; the UI converts to the user's preferred
 * unit for display/entry.
 *
 *   boxId = null -> measured at the base / whole hive lifted from the bottom
 *   side  = null -> whole/total weight (no specific edge)
 */
export const weightReadingSchema = z.object({
  id: z.uuid().optional(),
  value: z.number().finite().nonnegative(),
  unit: z.string().max(16).default('kg'),
  boxId: z.uuid().nullish(),
  side: measurementSideSchema.nullish(),
  recordedAt: isoDateTime().optional(),
});

export type WeightReading = z.infer<typeof weightReadingSchema>;

export const weightReadingResponseSchema = z.object({
  id: z.uuid(),
  value: z.number(),
  unit: z.string().nullable(),
  boxId: z.uuid().nullable(),
  side: measurementSideSchema.nullable(),
  recordedAt: z.iso.datetime(),
});

export type WeightReadingResponse = z.infer<typeof weightReadingResponseSchema>;

/**
 * Manual weight readings recorded without an inspection (e.g. a winter
 * weigh-in). Values are stored canonically in kilograms; recordedAt defaults
 * to the time of the request when omitted.
 */
export const createManualWeightsSchema = z.object({
  weights: z.array(weightReadingSchema).min(1).max(100),
});

export type CreateManualWeights = z.infer<typeof createManualWeightsSchema>;
