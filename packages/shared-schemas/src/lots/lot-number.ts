import { z } from 'zod';

export const DEFAULT_LOT_NUMBER_PATTERN = 'L{{year}}-{{seq}}';

const YEAR = '{{year}}';
const SEQ = '{{seq}}';
const SEQ_DIGITS = 3;

/** Text with an optional `{{year}}` and a required `{{seq}}`. */
export const lotNumberPatternSchema = z
  .string()
  .trim()
  .max(50)
  .refine(pattern => pattern.includes(SEQ), 'The pattern needs {{seq}}')
  .refine(
    pattern => !/[{}]/.test(pattern.replaceAll(YEAR, '').replaceAll(SEQ, '')),
    'Only {{year}} and {{seq}} can be used in braces',
  );

/** The sequence restarts for each period: the year, if the pattern has one. */
export const lotNumberPeriod = (pattern: string, year: number): string =>
  pattern.includes(YEAR) ? String(year) : '';

export const renderLotNumber = (
  pattern: string,
  { year, seq }: { year: number; seq: number },
): string =>
  pattern
    .replaceAll(YEAR, String(year))
    .replaceAll(SEQ, String(seq).padStart(SEQ_DIGITS, '0'));
