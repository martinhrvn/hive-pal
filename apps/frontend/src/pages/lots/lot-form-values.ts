export interface LotFormValues {
  number: string;
  honeyType: string;
  bottledAt: string;
  bestBefore: string;
  notes: string;
}

/** What the API expects: blank fields are cleared. */
export const toLotInput = (values: LotFormValues) => ({
  honeyType: values.honeyType || null,
  bottledAt: values.bottledAt || null,
  bestBefore: values.bestBefore || null,
  notes: values.notes || null,
});
