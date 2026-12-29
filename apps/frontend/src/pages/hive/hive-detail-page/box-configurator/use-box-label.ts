import { useTranslation } from 'react-i18next';
import { Box } from 'shared-schemas';
import { getBoxTypeLabel } from '@/utils/box-display';

/** A box's name, counted from the bottom: "Box 1: Brood". */
export const useBoxLabel = (box: Pick<Box, 'position' | 'type'>) => {
  const { t } = useTranslation('hive');
  return t('boxConfigurator.boxLabel', {
    number: box.position + 1,
    type: t(`layout.boxTypeLong.${box.type.toLowerCase()}`, {
      defaultValue: getBoxTypeLabel(box.type, 'long'),
    }),
  });
};
