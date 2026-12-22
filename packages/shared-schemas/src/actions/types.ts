import { z } from 'zod';

export enum ActionType {
  FEEDING = 'FEEDING',
  TREATMENT = 'TREATMENT',
  FRAME = 'FRAME',
  HARVEST = 'HARVEST',
  BOX_CONFIGURATION = 'BOX_CONFIGURATION',
  MAINTENANCE = 'MAINTENANCE',
  NOTE = 'NOTE',
  STATUS_CHANGE = 'STATUS_CHANGE',
  SPLIT = 'SPLIT',
  COMBINE = 'COMBINE',
  VARROA_COUNT = 'VARROA_COUNT',
  OTHER = 'OTHER',
}

export const actionTypeSchema = z.enum(ActionType);
