import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Boxes, Plus, Save, Snowflake, X } from 'lucide-react';
import { toast } from 'sonner';
import type { HiveDetailResponse } from 'shared-schemas';
import { useFrameSizes } from '@/api/hooks/useFrameSizes';
import { useUpdateHiveBoxes } from '@/api/hooks/useHives';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { BoxConfigPanel } from './BoxConfigPanel';
import { BoxStack } from './BoxStack';
import { createBox, useBoxLayout } from './use-box-layout';

interface BoxConfiguratorProps {
  hive: HiveDetailResponse | undefined;
}

/** The hive's Boxes tab: its box stack, and an editor for it. */
export const BoxConfigurator = ({ hive }: BoxConfiguratorProps) =>
  hive ? (
    // Keyed: the page stays mounted when going from one hive to another, and
    // unsaved changes must not carry over to the next hive.
    <HiveBoxes key={hive.id} hive={hive} />
  ) : (
    <Skeleton className="h-96 rounded-xl" />
  );

const HiveBoxes = ({ hive }: { hive: HiveDetailResponse }) => {
  const [editing, setEditing] = useState<{ boxId?: string } | null>(null);

  return editing ? (
    <BoxEditor
      hive={hive}
      openBoxId={editing.boxId}
      onClose={() => setEditing(null)}
    />
  ) : (
    <BoxViewer hive={hive} onEdit={boxId => setEditing({ boxId })} />
  );
};

/** The card both the viewer and the editor show the stack in. */
const BoxesCard = ({
  actions,
  children,
}: {
  actions: React.ReactNode;
  children: React.ReactNode;
}) => {
  const { t } = useTranslation('hive');
  return (
    <Card className="self-start lg:col-span-2">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">
            {t('boxConfigurator.title')}
          </CardTitle>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
};

const BoxViewer = ({
  hive,
  onEdit,
}: {
  hive: HiveDetailResponse;
  /** Opens the editor, on the given box if there is one. */
  onEdit: (boxId?: string) => void;
}) => {
  const { t } = useTranslation('hive');
  const { data: frameSizes } = useFrameSizes();
  const boxes = hive.boxes ?? [];
  const isEmpty = boxes.length === 0;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <BoxesCard
        actions={
          isEmpty ? null : (
            <Button onClick={() => onEdit()} size="sm" variant="outline">
              {t('boxConfigurator.editConfiguration')}
            </Button>
          )
        }
      >
        {isEmpty ? (
          <InlineEmptyState
            icon={<Boxes />}
            message={t('boxConfigurator.noBoxes')}
          >
            <Button onClick={() => onEdit()}>
              <Plus />
              {t('boxConfigurator.addBox')}
            </Button>
          </InlineEmptyState>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t('boxConfigurator.description')}
            </p>
            <BoxStack
              boxes={boxes}
              onOpenBox={onEdit}
              frameSizes={frameSizes}
              hiveId={hive.id}
            />
          </>
        )}
      </BoxesCard>
    </div>
  );
};

const BoxEditor = ({
  hive,
  openBoxId,
  onClose,
}: {
  hive: HiveDetailResponse;
  openBoxId?: string;
  onClose: () => void;
}) => {
  const { t } = useTranslation(['hive', 'common']);
  const updateBoxes = useUpdateHiveBoxes();
  const { data: frameSizes = [] } = useFrameSizes();
  // Unless a box was picked, opens with the bottom box's settings, so it's clear what can be changed.
  const layout = useBoxLayout(
    () => (hive.boxes?.length ? hive.boxes : [createBox(0, frameSizes)]),
    frameSizes,
    { selectMainBox: true, openBoxId },
  );
  const { boxes, selectedBox } = layout;
  const allWinterized = boxes.length > 0 && boxes.every(b => b.winterized);

  const handleSave = async () => {
    try {
      await updateBoxes.mutateAsync({
        id: hive.id,
        boxes: boxes.map(box => ({
          ...box,
          // New boxes only have an id of our own
          id: box.id?.startsWith('temp-') ? undefined : box.id,
        })),
        apiaryId: hive.apiaryId,
      });
      toast.success(t('hive:boxConfigurator.saveSuccess'));
      onClose();
    } catch {
      toast.error(t('hive:boxConfigurator.saveError'));
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <BoxesCard
        actions={
          <>
            <Button
              onClick={() => layout.winterizeAll(!allWinterized)}
              variant="outline"
              size="sm"
            >
              <Snowflake
                className={cn(boxes.some(b => b.winterized) && 'text-info')}
              />
              {allWinterized
                ? t('hive:boxConfigurator.unwinterize')
                : t('hive:boxConfigurator.winterizeAll')}
            </Button>
            <Button
              onClick={onClose}
              variant="outline"
              size="sm"
              disabled={updateBoxes.isPending}
            >
              <X />
              {t('common:actions.cancel')}
            </Button>
            <Button
              onClick={handleSave}
              size="sm"
              disabled={updateBoxes.isPending}
            >
              <Save />
              {t('common:actions.save')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('hive:boxConfigurator.description')}
        </p>
        <BoxStack
          boxes={boxes}
          editor={layout}
          frameSizes={frameSizes}
          hiveId={hive.id}
        />
        <Button
          onClick={layout.addBox}
          variant="outline"
          className="mx-auto flex w-full max-w-xs"
        >
          <Plus />
          {t('hive:boxConfigurator.addBox')}
        </Button>
      </BoxesCard>

      {selectedBox ? (
        <div ref={layout.panelRef} className="scroll-my-4">
          <BoxConfigPanel
            box={selectedBox}
            onUpdate={layout.updateBox}
            mainBox={layout.mainBox}
            frameSizes={frameSizes}
            hiveId={hive.id}
          />
        </div>
      ) : null}
    </div>
  );
};
