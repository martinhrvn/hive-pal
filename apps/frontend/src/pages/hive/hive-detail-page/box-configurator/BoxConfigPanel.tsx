import { useTranslation } from 'react-i18next';
import { ActionResponse, Box, FrameSize } from 'shared-schemas';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { BoxFields } from './BoxFields';
import { MaintenanceInline } from './MaintenancePopover';

interface BoxConfigPanelProps {
  box: Box;
  onUpdate: (box: Box) => void;
  frameSizes: FrameSize[];
  /** The hive's bottom box, which decides what fits above it. */
  mainBox?: Box;
  hiveId?: string;
  lastBoxMaintenance?: ActionResponse;
}

export const BoxConfigPanel = ({
  hiveId,
  lastBoxMaintenance,
  ...fields
}: BoxConfigPanelProps) => {
  const { t } = useTranslation('hive');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {t('boxConfigurator.boxProperties')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <BoxFields {...fields} />
        {hiveId && (
          <div className="space-y-2 border-t pt-5">
            <Label asChild>
              <p>{t('boxConfigurator.maintenance')}</p>
            </Label>
            <MaintenanceInline
              hiveId={hiveId}
              component="BOX"
              lastMaintenance={lastBoxMaintenance}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
