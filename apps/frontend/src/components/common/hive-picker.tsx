import { useTranslation } from 'react-i18next';
import { List, Map as MapIcon } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HiveMapSelect } from './hive-map-select';
import { HiveSelect, type HiveSelectProps } from './hive-select';

/**
 * Picks a hive from a list or from the apiary's layout. Use `HiveSelect` where
 * there is only room for the list.
 */
export const HivePicker = ({ placeholder, ...props }: HiveSelectProps) => {
  const { t } = useTranslation('hive');
  return (
    <Tabs defaultValue="list">
      <TabsList>
        <TabsTrigger value="list">
          <List aria-hidden />
          {t('picker.list')}
        </TabsTrigger>
        <TabsTrigger value="map">
          <MapIcon aria-hidden />
          {t('picker.map')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="list">
        <HiveSelect placeholder={placeholder} {...props} />
      </TabsContent>
      <TabsContent value="map" className="min-w-0">
        <HiveMapSelect {...props} />
      </TabsContent>
    </Tabs>
  );
};
