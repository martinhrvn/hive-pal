import { useTranslation } from 'react-i18next';
import { Box, FrameSize } from 'shared-schemas';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { BoxFields } from './BoxFields';
import { useBoxLabel } from './use-box-label';
import { MaintenanceInline } from './Maintenance';

interface BoxConfigPanelProps {
  box: Box;
  onUpdate: (box: Box) => void;
  frameSizes: FrameSize[];
  /** The hive's bottom box, which decides what fits above it. */
  mainBox?: Box;
  hiveId?: string;
}

export const BoxConfigPanel = ({ hiveId, ...fields }: BoxConfigPanelProps) => {
  const { t } = useTranslation('hive');
  const boxLabel = useBoxLabel(fields.box);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {t('boxConfigurator.boxProperties')}
        </CardTitle>
        <CardDescription>{boxLabel}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <BoxFields {...fields} />
        {hiveId ? (
          <div className="space-y-2 border-t pt-5">
            <Label asChild>
              <p>{t('boxConfigurator.maintenance')}</p>
            </Label>
            <MaintenanceInline hiveId={hiveId} component="BOX" />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};
