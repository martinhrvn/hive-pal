/** Lower-cases and strips diacritics so "vcely" finds "Včely". */
export const normaliseText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
