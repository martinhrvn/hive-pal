import { useTranslation } from 'react-i18next';
import { useCallback, useState } from 'react';
import {
  FeedingActionType,
  FeedingForm,
  FeedingView,
} from '@/pages/inspection/components/inspection-form/actions/feeding.tsx';
import {
  TreatmentActionType,
  TreatmentForm,
  TreatmentView,
} from '@/pages/inspection/components/inspection-form/actions/treatment.tsx';
import {
  FramesActionType,
  FramesForm,
  FramesView,
} from '@/pages/inspection/components/inspection-form/actions/frames.tsx';
import {
  NoteActionType,
  NoteForm,
  NoteView,
} from '@/pages/inspection/components/inspection-form/actions/note.tsx';
import {
  MaintenanceActionType,
  MaintenanceForm,
  MaintenanceView,
} from '@/pages/inspection/components/inspection-form/actions/maintenance.tsx';
import {
  StatusChangeActionType,
  StatusChangeForm,
  StatusChangeView,
} from '@/pages/inspection/components/inspection-form/actions/status-change.tsx';
import {
  VarroaCountActionType,
  VarroaCountForm,
  VarroaCountView,
} from '@/pages/inspection/components/inspection-form/actions/varroa-count.tsx';
import { BoxConfigurationAction } from '@/pages/inspection/components/inspection-form/actions/box-configuration.tsx';
import { Button } from '@/components/ui/button';
import { TEST_SELECTORS } from '@/utils/test-selectors.ts';
import { useFormContext } from 'react-hook-form';
import {
  ActionData,
  BoxConfigurationActionData,
  InspectionFormData,
} from './schema.ts';
import {
  ActionType as ActionTypeEnum,
  HiveStatus as HiveStatusEnum,
} from 'shared-schemas';
import {
  VarroaControlActionType,
  VarroaControlForm,
  VarroaControlView,
} from './actions/varroa-control';
import { AiBadge } from './ai-badge';
import type {
  AiFieldSuggestion,
  AiMergeState,
} from '@/pages/inspection/lib/inspection-ai-merge';
import { cn } from '@/lib/utils';
import { getActionMeta } from '@/lib/action-meta';
import { isAiActionField } from '@/pages/inspection/lib/inspection-ai-draft';
import type { Box } from 'shared-schemas';

// Action types offered as buttons; icon and label come from the shared map.
const ACTION_BUTTON_TYPES = [
  ActionTypeEnum.FEEDING,
  ActionTypeEnum.TREATMENT,
  ActionTypeEnum.VARROA_COUNT,
  ActionTypeEnum.VARROA_CONTROL,
  ActionTypeEnum.FRAME,
  ActionTypeEnum.MAINTENANCE,
  ActionTypeEnum.NOTE,
];

export type OtherActionType = {
  type: 'OTHER';
  notes: string;
};

export type ActionType =
  | FeedingActionType
  | TreatmentActionType
  | FramesActionType
  | MaintenanceActionType
  | NoteActionType
  | StatusChangeActionType
  | VarroaCountActionType
  | VarroaControlActionType
  | OtherActionType
  | BoxConfigurationActionData;

interface ActionsSectionProps {
  editMode?: boolean;
  isAiSuggested?: (field: string) => boolean;
  aiMergeState?: AiMergeState | null;
  onAcceptSuggestion?: (field: string) => void;
  onDismissSuggestion?: (field: string) => void;
  /** Current hive boxes — needed to seed the box configurator */
  hiveBoxes?: Box[];
  /** The hive's id — for the box configurator and its varroa thresholds */
  hiveId?: string;
  /** Brood-box frame count excluding this inspection's frame action */
  baseBroodFrames?: number | null;
  /** Total brood-box frame capacity (sum of maxFrameCount) */
  broodFrameCapacity?: number | null;
  /** The date the actions are recorded for. */
  date?: Date;
  /** Hide the Box Configuration action option — it's per-hive and doesn't
   *  make sense in bulk-create flows where the same form is applied to many
   *  hives. */
  disableBoxConfig?: boolean;
  /** Enable the "Change Status" action option (inspection form only). */
  enableStatusChange?: boolean;
  /** The hive's current status — used to seed and label the status change. */
  hiveStatus?: HiveStatusEnum;
  /** Open this action's form on mount (e.g. "Record varroa count"). */
  initialSelectedAction?: ActionType['type'];
}

const getActionRecord = (action: unknown): Record<string, unknown> | null => {
  return action && typeof action === 'object'
    ? (action as Record<string, unknown>)
    : null;
};

const getActionType = (action: unknown): string => {
  const record = getActionRecord(action);
  return typeof record?.type === 'string' ? record.type : 'UNKNOWN';
};

const formatActionDetails = (action: Record<string, unknown>): string => {
  const entries = Object.entries(action).filter(
    ([key, value]) =>
      key !== 'type' &&
      value !== undefined &&
      value !== null &&
      !(typeof value === 'string' && value.trim() === ''),
  );

  return entries.map(([key, value]) => `${key}: ${String(value)}`).join('\n');
};

const AiActionSuggestionCard = ({
  suggestion,
  onAccept,
  onDismiss,
}: {
  suggestion: AiFieldSuggestion;
  onAccept?: (field: string) => void;
  onDismiss?: (field: string) => void;
}) => {
  const { t } = useTranslation(['inspection', 'ai', 'common']);
  const action = getActionRecord(suggestion.aiValue);

  if (!action) return null;

  const actionType = getActionType(action);
  const details = formatActionDetails(action);

  return (
    <div
      data-ai-field={suggestion.field}
      className="rounded-md border border-info/30 bg-info-muted/40 p-3"
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="font-medium">
          {t(getActionMeta(actionType).labelKey)}
        </span>
        <AiBadge />
      </div>

      {details && (
        <pre className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
          {details}
        </pre>
      )}

      <div className="mt-3 flex items-center gap-2">
        <span
          className={cn(
            'text-xs',
            suggestion.hasConflict
              ? 'text-warning-foreground'
              : 'text-info-foreground',
          )}
        >
          {suggestion.hasConflict
            ? t('ai:suggestion.conflict')
            : t('ai:suggestion.willFill')}
        </span>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => onAccept?.(suggestion.field)}
        >
          {t('ai:preview.accept')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => onDismiss?.(suggestion.field)}
        >
          {t('ai:preview.dismiss')}
        </Button>
      </div>
    </div>
  );
};

type SaveAction = (action: ActionType) => void;
type RemoveAction = (type: ActionType['type']) => void;

interface ActionEditorContext {
  onSave: SaveAction;
  onRemove: RemoveAction;
  baseBroodFrames?: number | null;
  broodFrameCapacity?: number | null;
  hiveStatus?: HiveStatusEnum;
  hiveId?: string;
  date?: Date;
}

/** Form for a new action of the selected type. */
const NewActionForm = ({
  type,
  onSave,
  onRemove,
  baseBroodFrames,
  broodFrameCapacity,
  hiveStatus,
  hiveId,
  date,
}: ActionEditorContext & { type: string }) => {
  switch (type) {
    case 'FEEDING':
      return <FeedingForm onSave={onSave} onRemove={onRemove} />;
    case 'TREATMENT':
      return <TreatmentForm date={date} onSave={onSave} onRemove={onRemove} />;
    case 'VARROA_COUNT':
      return (
        <VarroaCountForm onSave={onSave} onRemove={onRemove} hiveId={hiveId} />
      );
    case 'VARROA_CONTROL':
      return <VarroaControlForm onSave={onSave} onRemove={onRemove} />;
    case 'FRAME':
      return (
        <FramesForm
          onSave={onSave}
          onRemove={onRemove}
          baseBroodFrames={baseBroodFrames}
          broodFrameCapacity={broodFrameCapacity}
        />
      );
    case 'MAINTENANCE':
      return <MaintenanceForm onSave={onSave} onRemove={onRemove} />;
    case 'NOTE':
      return <NoteForm onSave={onSave} onRemove={onRemove} />;
    case 'STATUS_CHANGE':
      return (
        <StatusChangeForm
          onSave={onSave}
          onRemove={onRemove}
          currentStatus={hiveStatus}
        />
      );
    default:
      return null;
  }
};

/** Saved action with its own edit/remove controls. */
const SavedActionView = ({
  action,
  onSave,
  onRemove,
  baseBroodFrames,
  broodFrameCapacity,
  hiveStatus,
  hiveId,
  date,
}: ActionEditorContext & { action: ActionType }) => {
  switch (action.type) {
    case 'FEEDING':
      return (
        <FeedingView action={action} onSave={onSave} onRemove={onRemove} />
      );
    case 'TREATMENT':
      return (
        <TreatmentView
          action={action}
          date={date}
          onSave={onSave}
          onRemove={onRemove}
        />
      );
    case 'VARROA_COUNT':
      return (
        <VarroaCountView
          action={action}
          onSave={onSave}
          onRemove={onRemove}
          hiveId={hiveId}
        />
      );
    case 'VARROA_CONTROL':
      return (
        <VarroaControlView
          action={action}
          onSave={onSave}
          onRemove={onRemove}
        />
      );
    case 'FRAME':
      return (
        <FramesView
          action={action}
          onSave={onSave}
          onRemove={onRemove}
          baseBroodFrames={baseBroodFrames}
          broodFrameCapacity={broodFrameCapacity}
        />
      );
    case 'MAINTENANCE':
      return (
        <MaintenanceView action={action} onSave={onSave} onRemove={onRemove} />
      );
    case 'NOTE':
      return <NoteView action={action} onSave={onSave} onRemove={onRemove} />;
    case 'STATUS_CHANGE':
      return (
        <StatusChangeView
          action={action}
          onSave={onSave}
          onRemove={onRemove}
          currentStatus={hiveStatus}
        />
      );
    case 'OTHER':
      // Shown with the note editor, but saved back as OTHER.
      return (
        <NoteView
          action={{ type: 'NOTE', notes: action.notes }}
          onSave={note => onSave({ type: 'OTHER', notes: note.notes })}
          onRemove={() => onRemove('OTHER')}
        />
      );
    default:
      return null;
  }
};

export const ActionsSection: React.FC<ActionsSectionProps> = ({
  editMode = false,
  isAiSuggested,
  aiMergeState,
  onAcceptSuggestion,
  onDismissSuggestion,
  hiveBoxes = [],
  hiveId,
  date,
  baseBroodFrames,
  broodFrameCapacity,
  disableBoxConfig = false,
  enableStatusChange = false,
  hiveStatus,
  initialSelectedAction,
}) => {
  const { t } = useTranslation('inspection');
  const { setValue, getValues, watch, formState } =
    useFormContext<InspectionFormData>();

  const availableActionTypes: string[] = enableStatusChange
    ? [...ACTION_BUTTON_TYPES, ActionTypeEnum.STATUS_CHANGE]
    : ACTION_BUTTON_TYPES;

  const [selectedAction, setSelectedAction] = useState<string | null>(
    initialSelectedAction ?? null,
  );

  const formActions = watch('actions') || [];

  // Each AI-suggested action is its own suggestion ("actions.<i>") so the
  // user can accept or dismiss them individually.
  const actionSuggestions = Object.values(
    aiMergeState?.suggestions ?? {},
  ).filter(
    suggestion =>
      isAiActionField(suggestion.field) &&
      (isAiSuggested?.(suggestion.field) ?? true),
  );

  const pendingActionSuggestions = actionSuggestions.filter(
    suggestion => suggestion.status === 'pending',
  );
  const isPending = pendingActionSuggestions.length > 0;

  const visibleActionTypes = new Set([
    ...formActions
      .map(action => action.type)
      .filter(type => typeof type === 'string'),
    ...pendingActionSuggestions
      .map(suggestion => getActionType(suggestion.aiValue))
      .filter(type => type !== 'UNKNOWN'),
  ]);

  const handleSave = useCallback(
    (action: ActionType) => {
      const currentActions = getValues('actions') || [];
      const updatedActions = [
        ...currentActions.filter(a => a.type !== action.type),
        action as ActionData,
      ];

      setValue('actions', updatedActions, {
        shouldDirty: true,
        shouldTouch: true,
      });
      setSelectedAction(null);
    },
    [getValues, setValue],
  );

  const handleRemove = useCallback(
    (actionType: ActionType['type']) => {
      const currentActions = getValues('actions') || [];
      setValue(
        'actions',
        currentActions.filter(a => a.type !== actionType),
        { shouldDirty: true, shouldTouch: true },
      );
    },
    [getValues, setValue],
  );

  const existingBoxConfigAction = formActions.find(
    a => a.type === 'BOX_CONFIGURATION',
  );

  const editorContext: ActionEditorContext = {
    onSave: handleSave,
    onRemove: handleRemove,
    baseBroodFrames,
    broodFrameCapacity,
    hiveStatus,
    hiveId,
    date,
  };

  return (
    <div
      className={cn(
        'rounded-md p-3 transition-colors',
        isPending && 'border border-info/30 bg-info-muted/40',
      )}
    >
      <h3 className="my-4 flex items-center gap-2 text-lg font-medium">
        <span>
          {editMode
            ? t('inspection:form.actions.titleSingular')
            : t('inspection:form.actions.title')}
        </span>
        {actionSuggestions.length > 0 && <AiBadge />}
      </h3>

      {pendingActionSuggestions.length > 0 && (
        <div className="mb-4 space-y-3">
          {pendingActionSuggestions.map(suggestion => (
            <AiActionSuggestionCard
              key={suggestion.field}
              suggestion={suggestion}
              onAccept={onAcceptSuggestion}
              onDismiss={onDismissSuggestion}
            />
          ))}
        </div>
      )}

      {!editMode && (
        <div
          data-test={TEST_SELECTORS.ACTION_BUTTONS}
          className="flex flex-wrap gap-2"
        >
          {availableActionTypes.map(type => {
            if (visibleActionTypes.has(type)) return null;
            const { Icon, labelKey } = getActionMeta(type);

            return (
              <Button
                size="sm"
                type="button"
                onClick={() => setSelectedAction(type)}
                key={type}
              >
                <Icon className="size-4" />
                {t(labelKey)}
              </Button>
            );
          })}

          {!disableBoxConfig && (
            <BoxConfigurationAction
              initialBoxes={hiveBoxes}
              hiveId={hiveId}
              onSave={handleSave}
              onRemove={() => handleRemove(ActionTypeEnum.BOX_CONFIGURATION)}
              existingAction={existingBoxConfigAction}
            />
          )}
        </div>
      )}

      {selectedAction && (
        <NewActionForm type={selectedAction} {...editorContext} />
      )}

      {formState.errors.actions && (
        <div className="text-destructive">
          {formState.errors.actions.message}
        </div>
      )}

      <div
        className="flex flex-col divide-y"
        data-test={TEST_SELECTORS.SELECTED_ACTIONS}
      >
        {formActions
          .filter(a => a.type !== 'BOX_CONFIGURATION') // rendered via BoxConfigurationAction above
          .map((action, index) => (
            <div key={`${action.type}-${index}`}>
              <SavedActionView
                action={action as ActionType}
                {...editorContext}
              />
            </div>
          ))}
      </div>
    </div>
  );
};
