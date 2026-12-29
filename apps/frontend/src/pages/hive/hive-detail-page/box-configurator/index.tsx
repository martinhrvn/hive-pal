import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Save, X, Snowflake } from 'lucide-react';
import { ActionType, HiveDetailResponse } from 'shared-schemas';
import { BoxStack } from './BoxStack';
import { BoxConfigPanel } from './BoxConfigPanel';
import { useBoxLayout } from './use-box-layout';
import { useUpdateHiveBoxes } from '@/api/hooks/useHives';
import { useFrameSizes, useActions } from '@/api/hooks';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

interface BoxConfiguratorProps {
  hive: HiveDetailResponse | undefined;
}

export const BoxConfigurator = ({ hive }: BoxConfiguratorProps) => {
  const { t } = useTranslation('hive');
  const [isEditing, setIsEditing] = useState(false);
  const updateBoxesMutation = useUpdateHiveBoxes();
  const { data: frameSizes = [] } = useFrameSizes();
  const { data: maintenanceActions = [] } = useActions(
    hive?.id ? { hiveId: hive.id, type: ActionType.MAINTENANCE } : undefined,
    { enabled: !!hive?.id },
  );

  const layout = useBoxLayout(hive?.boxes ?? [], frameSizes);
  const { boxes, setBoxes, selectedBox, setSelectedBoxId } = layout;

  const allWinterized = boxes.length > 0 && boxes.every(b => b.winterized);
  const anyWinterized = boxes.some(b => b.winterized);

  const handleEdit = () => {
    setIsEditing(true);
    // Open with the bottom box's settings, so it's clear what can be changed.
    setSelectedBoxId(layout.mainBox?.id ?? null);
  };

  const handleWinterizeAll = (winterized: boolean) =>
    setBoxes(boxes.map(box => ({ ...box, winterized })));

  const handleSave = async () => {
    if (!hive?.id) return;

    try {
      await updateBoxesMutation.mutateAsync({
        id: hive.id,
        boxes: boxes.map(box => ({
          ...box,
          // Remove temporary IDs
          id: box.id?.startsWith('temp-') ? undefined : box.id,
        })),
        apiaryId: hive.apiaryId,
      });
      toast.success(t('boxConfigurator.saveSuccess'));
      setIsEditing(false);
    } catch {
      toast.error(t('boxConfigurator.saveError'));
    }
  };

  const handleCancel = () => {
    setBoxes(hive?.boxes || []);
    setIsEditing(false);
    setSelectedBoxId(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-lg">
                {t('boxConfigurator.title')}
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                {isEditing ? (
                  <>
                    <Button
                      onClick={() => handleWinterizeAll(!allWinterized)}
                      variant="outline"
                      size="sm"
                      title={
                        allWinterized
                          ? t('boxConfigurator.removeWinterization')
                          : t('boxConfigurator.winterizeAllBoxes')
                      }
                    >
                      <Snowflake className={cn(anyWinterized && 'text-info')} />
                      {allWinterized
                        ? t('boxConfigurator.unwinterize')
                        : t('boxConfigurator.winterizeAll')}
                    </Button>
                    <Button onClick={handleCancel} variant="outline" size="sm">
                      <X />
                      {t('boxConfigurator.cancel')}
                    </Button>
                    <Button
                      onClick={handleSave}
                      size="sm"
                      disabled={updateBoxesMutation.isPending}
                    >
                      <Save />
                      {t('boxConfigurator.save')}
                    </Button>
                  </>
                ) : (
                  <Button onClick={handleEdit} size="sm" variant="outline">
                    {t('boxConfigurator.editConfiguration')}
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t('boxConfigurator.description')}
              </p>

              <BoxStack
                boxes={boxes}
                selectedBoxId={selectedBox?.id}
                onSelectBox={layout.selectBox}
                onMoveBox={layout.moveBox}
                onRemoveBox={layout.removeBox}
                isEditing={isEditing}
                frameSizes={frameSizes}
                hiveId={hive?.id}
                maintenanceActions={maintenanceActions}
              />

              {isEditing && (
                <div className="flex justify-center">
                  <Button
                    onClick={layout.addBox}
                    variant="outline"
                    className="w-full max-w-xs"
                  >
                    <Plus />
                    {t('boxConfigurator.addBox')}
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {isEditing && selectedBox && (
        <div ref={layout.panelRef} className="scroll-my-4 lg:col-span-1">
          <BoxConfigPanel
            box={selectedBox}
            onUpdate={layout.updateBox}
            mainBox={layout.mainBox}
            frameSizes={frameSizes}
            hiveId={hive?.id}
            lastBoxMaintenance={maintenanceActions.find(
              a =>
                a.details?.type === 'MAINTENANCE' &&
                a.details.component === 'BOX',
            )}
          />
        </div>
      )}
    </div>
  );
};
