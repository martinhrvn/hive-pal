import {
  BadRequestException,
  Injectable,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { HiveUpdatedEvent } from '../events/hive.events';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { QueenMovementService } from '../queens/queen-movement.service';

import { z } from 'zod';
import { Prisma } from '@/prisma/client';
import {
  ActionFilter,
  ActionResponse,
  ActionType,
  boxTypeSchema,
  CombineRole,
  CreateAction,
  CreateStandaloneAction,
  endsBeforeStart,
  HiveStatus,
  OtherQueenFate,
  getBuiltinFeedType,
  UpdateAction,
  UserPreferences,
  SplitQueenSource,
} from 'shared-schemas';

const boxesSchema = z
  .array(z.object({ type: boxTypeSchema, frameCount: z.int().min(0) }))
  .nullable();
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import { apiaryReadScope, apiaryWriteScope } from '../common';
import { SPLIT_FOLLOWUP_TITLE } from '../hives/split.service';
import { hiveStatusData } from '../hives/layout-position';
import { parseBoxSnapshots } from '../hives/box-layout';
import {
  FeedSpecValues,
  FeedingDetails,
  builtinFeedTypeId,
  deriveFeeding,
  sameFeedLabel,
} from './feeding-derivation';

/**
 * A NOTE has no detail table: its content is stored in the action's notes
 * column (and read back from there by mapPrismaToDto). Take it from
 * details.content, falling back to notes for clients that only send notes.
 */
const actionNotes = (
  notes: string | undefined,
  details: CreateAction['details'] | undefined,
): string | undefined =>
  details?.type === ActionType.NOTE ? details.content || notes : notes;

const ACTION_INCLUDE = {
  feedingAction: true,
  treatmentAction: true,
  frameAction: true,
  harvestAction: true,
  boxConfigurationAction: true,
  maintenanceAction: true,
  statusChangeAction: true,
  splitAction: true,
  combineAction: true,
  varroaCountAction: true,
  varroaControlAction: true,
  createdByUser: { select: { name: true, email: true } },
} satisfies Prisma.ActionInclude;

/**
 * SPLIT and COMBINE are structural, paired records: only the dedicated hive
 * endpoints (POST /hives/:id/split, POST /hives/:id/combine) may write them.
 */
const STRUCTURAL_ACTION_TYPES: ReadonlySet<ActionType> = new Set([
  ActionType.SPLIT,
  ActionType.COMBINE,
]);

/** Action types the varroa alerts depend on: writing one re-checks the hive. */
const VARROA_ALERT_ACTION_TYPES: ReadonlySet<ActionType> = new Set([
  ActionType.TREATMENT,
  ActionType.VARROA_COUNT,
  ActionType.VARROA_CONTROL,
]);

const assertCreatableActionType = (type: ActionType): void => {
  if (STRUCTURAL_ACTION_TYPES.has(type)) {
    throw new BadRequestException(`${type} actions cannot be created directly`);
  }
};

const assertTreatmentEndsAfterStart = (
  date: Date,
  endDate: Date | string | null | undefined,
): void => {
  if (endsBeforeStart({ date, endDate })) {
    throw new BadRequestException(
      'The end of a treatment cannot be before its start',
    );
  }
};

const treatmentEndDate = (details: CreateAction['details'] | undefined) =>
  details?.type === ActionType.TREATMENT ? details.endDate : null;

type ActionWithRelations = Prisma.ActionGetPayload<{
  include: typeof ACTION_INCLUDE;
}>;

@Injectable()
export class ActionsService {
  private readonly logger = new Logger(ActionsService.name);

  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
    private eventEmitter: EventEmitter2,
    private queenMovements: QueenMovementService,
  ) {}

  /**
   * Re-runs the hive's alert checks when a varroa-related action was written.
   * Call after the transaction commits. Awaited, so the alerts are up to date
   * by the time the client refetches them.
   */
  private async recheckVarroaAlerts(
    hive: { id: string | null; apiaryId?: string | null },
    userId: string,
    ...types: (string | undefined)[]
  ): Promise<void> {
    if (!hive.id) return;
    if (
      !types.some((type) => VARROA_ALERT_ACTION_TYPES.has(type as ActionType))
    )
      return;
    await this.eventEmitter.emitAsync(
      'hive.updated',
      new HiveUpdatedEvent(hive.id, hive.apiaryId ?? '', userId, 'general'),
    );
  }

  /**
   * The acting user's own feed type a feeding refers to, by feedTypeId or by
   * its label sent as feedType.
   */
  private async findUserFeedType(
    details: FeedingDetails,
    userId: string | undefined,
    tx: Prisma.TransactionClient,
  ): Promise<(FeedSpecValues & { id: string }) | undefined> {
    if (!userId) return undefined;
    const select = { id: true, label: true, density: true, sugarContent: true };
    if (details.feedTypeId) {
      const byId = await tx.userFeedType.findFirst({
        where: { id: details.feedTypeId, userId },
        select,
      });
      return byId ?? undefined;
    }
    const own = await tx.userFeedType.findMany({
      where: { userId, archived: false },
      select,
    });
    return own.find((feed) => sameFeedLabel(feed.label, details.feedType));
  }

  /**
   * Creates type-specific action details within a transaction
   */
  private async createActionDetails(
    actionId: string,
    details: CreateAction['details'],
    tx: Prisma.TransactionClient,
    userId?: string,
  ): Promise<void> {
    if (!details) return;

    switch (details.type) {
      case ActionType.NOTE:
        // Content is stored in notes field, no additional table needed
        break;
      case ActionType.FEEDING: {
        // v2: recompute the derived values server-side (client values are a
        // convenience only) so amountG/sugarG stay trustworthy for reports.
        // The feed type's spec fills in what API/MCP clients leave out.
        const builtinId = builtinFeedTypeId(details);
        const builtin = builtinId ? getBuiltinFeedType(builtinId) : undefined;
        const spec =
          builtin ?? (await this.findUserFeedType(details, userId, tx));
        const derived = deriveFeeding(details, spec);
        await tx.feedingAction.create({
          data: {
            actionId,
            feedType: details.feedType,
            amount: details.amount,
            unit: details.unit,
            concentration: details.concentration,
            feedTypeId: details.feedTypeId ?? spec?.id,
            enteredAmount: derived.enteredAmount,
            enteredUnit: derived.enteredUnit,
            amountG: derived.amountG,
            density: derived.density,
            sugarContent: derived.sugarContent,
            sugarG: derived.sugarG,
            waterAddedMl: details.waterAddedMl,
          },
        });
        break;
      }
      case ActionType.FRAME:
        await tx.frameAction.create({
          data: {
            actionId,
            quantity: details.quantity,
          },
        });
        break;
      case ActionType.TREATMENT:
        await tx.treatmentAction.create({
          data: {
            actionId,
            product: details.product,
            productId: details.productId ?? null,
            quantity: details.quantity,
            unit: details.unit,
            duration: details.duration,
            endDate: details.endDate ? new Date(details.endDate) : null,
            batchNumber: details.batchNumber ?? null,
            supplier: details.supplier ?? null,
            prescriptionNumber: details.prescriptionNumber ?? null,
            prescribingVet: details.prescribingVet ?? null,
            miteCountMethod: details.miteCountMethod ?? null,
            miteCountBefore: details.miteCountBefore ?? null,
            miteCountAfter: details.miteCountAfter ?? null,
            miteSampleSize: details.miteSampleSize ?? null,
          },
        });
        break;
      case ActionType.BOX_CONFIGURATION:
        await tx.boxConfigurationAction.create({
          data: {
            actionId,
            boxesAdded: details.boxesAdded,
            boxesRemoved: details.boxesRemoved,
            framesAdded: details.framesAdded,
            framesRemoved: details.framesRemoved,
            totalBoxes: details.totalBoxes,
            totalFrames: details.totalFrames,
            boxes: details.boxes ?? [],
          },
        });
        break;
      case ActionType.HARVEST:
        await tx.harvestAction.create({
          data: {
            actionId,
            amount: details.amount,
            unit: details.unit,
          },
        });
        break;
      case ActionType.MAINTENANCE:
        await tx.maintenanceAction.create({
          data: {
            actionId,
            component: details.component,
            status: details.status,
          },
        });
        break;
      case ActionType.VARROA_COUNT:
        await tx.varroaCountAction.create({
          data: {
            actionId,
            method: details.method,
            mites: details.mites,
            sampleSize: details.sampleSize ?? null,
            days: details.days ?? null,
          },
        });
        break;
      case ActionType.VARROA_CONTROL:
        await tx.varroaControlAction.create({
          data: {
            actionId,
            method: details.method,
            frames: details.frames ?? null,
            days: details.days ?? null,
          },
        });
        break;
      case ActionType.STATUS_CHANGE: {
        // Derive the previous status from the hive's current status unless the
        // caller supplied one explicitly.
        let fromStatus: HiveStatus | null = details.fromStatus ?? null;
        if (fromStatus == null) {
          const action = await tx.action.findUnique({
            where: { id: actionId },
            select: { hiveId: true },
          });
          if (action?.hiveId) {
            const hive = await tx.hive.findUnique({
              where: { id: action.hiveId },
              select: { status: true },
            });
            fromStatus = (hive?.status as HiveStatus) ?? null;
          }
        }
        await tx.statusChangeAction.create({
          data: {
            actionId,
            fromStatus,
            toStatus: details.toStatus,
          },
        });
        break;
      }
      case ActionType.SPLIT:
      case ActionType.COMBINE:
        // Structural, paired records: only the dedicated hive endpoints
        // (POST /hives/:id/split, POST /hives/:id/combine) may write them.
        throw new BadRequestException(
          `${details.type} actions cannot be created directly`,
        );
    }
  }

  /**
   * Recalculates a hive's live status from its status-change actions: the hive
   * reflects the `toStatus` of the latest-dated STATUS_CHANGE action. This keeps
   * "newest change wins" — a back-dated change never overrides a more recent one.
   */
  private async recomputeHiveStatusFromChanges(
    hiveId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    // Being absorbed into another colony (the ABSORBED side of a COMBINE)
    // archives the hive, so it counts as a status change to ARCHIVED.
    const latest = await tx.action.findFirst({
      where: {
        hiveId,
        OR: [
          { type: ActionType.STATUS_CHANGE },
          { type: ActionType.COMBINE, combineAction: { role: 'ABSORBED' } },
        ],
      },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      include: { statusChangeAction: true },
    });
    const status: HiveStatus | undefined =
      (latest?.type as ActionType) === ActionType.COMBINE
        ? HiveStatus.ARCHIVED
        : (latest?.statusChangeAction?.toStatus as HiveStatus | undefined);
    if (status) {
      await tx.hive.update({
        where: { id: hiveId },
        data: hiveStatusData(status),
      });
    }
  }

  /**
   * Fetches user preferences with fallback to defaults
   */
  private async getUserPreferencesWithFallback(
    userId: string,
  ): Promise<UserPreferences | null> {
    try {
      return await this.usersService.getUserPreferences(userId);
    } catch {
      return null;
    }
  }

  /**
   * Convert volume from liters to user's preferred unit
   */
  private convertVolumeForUser(
    volumeLiters: number,
    userPreference: 'metric' | 'imperial' = 'metric',
  ): { value: number; unit: string } {
    if (userPreference === 'imperial') {
      const fluidOunces = volumeLiters * 33.814;

      if (fluidOunces < 32) {
        return {
          value: Math.round(fluidOunces * 10) / 10,
          unit: 'fl oz',
        };
      } else if (fluidOunces < 128) {
        const quarts = volumeLiters * 1.05669;
        return {
          value: Math.round(quarts * 100) / 100,
          unit: 'qt',
        };
      } else {
        const gallons = volumeLiters * 0.264172;
        return {
          value: Math.round(gallons * 100) / 100,
          unit: 'gal',
        };
      }
    }

    // Metric: show in ml for small volumes, L for larger
    if (volumeLiters < 1) {
      const milliliters = volumeLiters * 1000;
      return {
        value: Math.round(milliliters),
        unit: 'ml',
      };
    }

    return {
      value: Math.round(volumeLiters * 100) / 100,
      unit: 'L',
    };
  }

  /**
   * Convert weight from kg to user's preferred unit
   */
  private convertWeightForUser(
    weightKg: number,
    userPreference: 'metric' | 'imperial' = 'metric',
  ): { value: number; unit: string } {
    if (userPreference === 'imperial') {
      const pounds = weightKg * 2.20462;
      return {
        value: Math.round(pounds * 100) / 100,
        unit: 'lb',
      };
    }

    return {
      value: Math.round(weightKg * 100) / 100,
      unit: 'kg',
    };
  }

  /**
   * Convert mass from grams to user's preferred unit (for small quantities like treatments)
   */
  private convertMassForUser(
    massGrams: number,
    userPreference: 'metric' | 'imperial' = 'metric',
  ): { value: number; unit: string } {
    if (userPreference === 'imperial') {
      const ounces = massGrams * 0.035274;
      return {
        value: Math.round(ounces * 10) / 10,
        unit: 'oz',
      };
    }

    return {
      value: Math.round(massGrams * 10) / 10,
      unit: 'g',
    };
  }

  /**
   * Creates actions for an inspection within a transaction
   * @param inspectionId The ID of the inspection to add actions to
   * @param actions Array of actions to create
   * @param tx Prisma transaction client
   * @param newDate The inspection's new date, when it is being changed too
   */
  async createActions(
    inspectionId: string,
    actions: CreateAction[],
    tx: Prisma.TransactionClient,
    userId?: string,
    newDate?: Date,
  ): Promise<void> {
    if (!actions || actions.length === 0) {
      return;
    }
    actions.forEach(({ type }) => assertCreatableActionType(type));

    // Get the hiveId from the inspection
    const inspection = await tx.inspection.findUnique({
      where: { id: inspectionId },
      select: { hiveId: true, date: true },
    });

    if (!inspection) {
      throw new Error('Inspection not found');
    }
    const date = newDate ?? inspection.date;
    actions.forEach(({ details }) =>
      assertTreatmentEndsAfterStart(date, treatmentEndDate(details)),
    );

    // The actions are independent of each other; the transaction runs the
    // queries on its one connection.
    await Promise.all(
      actions.map(async ({ type, notes, details }) => {
        // Create the base action
        const createdAction = await tx.action.create({
          data: {
            hiveId: inspection.hiveId,
            inspectionId,
            type,
            notes: actionNotes(notes, details),
            date,
            ...(userId && { createdByUserId: userId }),
          },
        });

        // Add type-specific details
        await this.createActionDetails(createdAction.id, details, tx, userId);
      }),
    );

    // If any status change was logged, re-derive the hive's live status.
    if (actions.some((a) => a.type === ActionType.STATUS_CHANGE)) {
      await this.recomputeHiveStatusFromChanges(inspection.hiveId, tx);
    }
  }

  /**
   * Deletes all actions for an inspection within a transaction
   * @param inspectionId The ID of the inspection to delete actions from
   * @param tx Prisma transaction client
   */
  async deleteActions(
    inspectionId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    // Get all actions for this inspection
    const existingActions = await tx.action.findMany({
      where: { inspectionId },
      select: { id: true },
    });

    // Delete all related action details
    const where = { actionId: { in: existingActions.map((a) => a.id) } };
    await tx.feedingAction.deleteMany({ where });
    await tx.treatmentAction.deleteMany({ where });
    await tx.frameAction.deleteMany({ where });
    await tx.harvestAction.deleteMany({ where });
    await tx.boxConfigurationAction.deleteMany({ where });
    await tx.maintenanceAction.deleteMany({ where });
    await tx.statusChangeAction.deleteMany({ where });
    await tx.splitAction.deleteMany({ where });
    await tx.combineAction.deleteMany({ where });
    await tx.varroaCountAction.deleteMany({ where });
    await tx.varroaControlAction.deleteMany({ where });

    // Delete all actions
    await tx.action.deleteMany({
      where: { inspectionId },
    });
  }

  /**
   * Updates actions for an inspection within a transaction
   * @param inspectionId The ID of the inspection to update actions for
   * @param actions New actions array
   * @param tx Prisma transaction client
   * @param newDate The inspection's new date, when it is being changed too
   */
  async updateActions(
    inspectionId: string,
    actions: CreateAction[],
    tx: Prisma.TransactionClient,
    userId?: string,
    newDate?: Date,
  ): Promise<void> {
    // Delete existing actions
    await this.deleteActions(inspectionId, tx);

    // Create new actions if provided
    if (actions && actions.length > 0) {
      await this.createActions(inspectionId, actions, tx, userId, newDate);
    }

    // Re-derive the hive's live status in case a status change was added,
    // edited, or removed by this update.
    const inspection = await tx.inspection.findUnique({
      where: { id: inspectionId },
      select: { hiveId: true },
    });
    if (inspection) {
      await this.recomputeHiveStatusFromChanges(inspection.hiveId, tx);
    }
  }

  /**
   * Find all actions based on filter criteria
   * @param filter Filter criteria for actions
   * @returns Array of action responses
   */
  async findAll(
    filter: ActionFilter & ApiaryScopeFilter,
  ): Promise<ActionResponse[]> {
    const whereClause: Prisma.ActionWhereInput = {
      type: filter.type ?? undefined,
      // Filter by date range (using action date now, not inspection date)
      ...(filter.startDate || filter.endDate
        ? {
            date: {
              ...(filter.startDate && { gte: new Date(filter.startDate) }),
              ...(filter.endDate && { lte: new Date(filter.endDate) }),
            },
          }
        : {}),
      // Filter by hive if specified
      ...(filter.hiveId && { hiveId: filter.hiveId }),
      // Scope to the selected apiary, or to every apiary the user can access.
      hive: { apiary: apiaryReadScope(filter) },
    };

    const actions = await this.prisma.action.findMany({
      where: whereClause,
      orderBy: [{ date: 'desc' }, { id: 'asc' }],
      include: ACTION_INCLUDE,
    });

    // Get user preferences for unit conversion
    const userPreferences = filter.userId
      ? await this.getUserPreferencesWithFallback(filter.userId)
      : null;

    return actions.map((action) =>
      this.mapPrismaToDto(action, userPreferences),
    );
  }

  /**
   * Creates a standalone action (not tied to an inspection)
   * @param createActionDto The action data to create
   * @param apiaryId The apiary ID for authorization
   * @param userId The user ID for authorization
   * @returns The created action
   */
  async createStandaloneAction(
    createActionDto: CreateStandaloneAction,
    filter: ApiaryScopeFilter,
  ): Promise<ActionResponse> {
    // The user must be able to write to the hive's apiary.
    const hive = await this.prisma.hive.findFirst({
      where: {
        id: createActionDto.hiveId,
        apiary: apiaryWriteScope(filter),
      },
    });

    if (!hive) {
      throw new ForbiddenException('Hive not found or access denied');
    }

    const { type, notes, details } = createActionDto;
    assertCreatableActionType(type);
    const date = createActionDto.date
      ? new Date(createActionDto.date)
      : new Date();
    assertTreatmentEndsAfterStart(date, treatmentEndDate(details));

    // Use transaction to create action and related details
    const result = await this.prisma.$transaction(async (tx) => {
      // Create the base action
      const createdAction = await tx.action.create({
        data: {
          hiveId: createActionDto.hiveId,
          type,
          notes: actionNotes(notes, details),
          date,
          createdByUserId: filter.userId,
        },
      });

      // Add type-specific details
      await this.createActionDetails(
        createdAction.id,
        details,
        tx,
        filter.userId,
      );

      // A standalone status change updates the hive's live status (newest wins).
      if (type === ActionType.STATUS_CHANGE) {
        await this.recomputeHiveStatusFromChanges(createActionDto.hiveId, tx);
      }

      // Fetch the complete action with relations
      return await tx.action.findUnique({
        where: { id: createdAction.id },
        include: ACTION_INCLUDE,
      });
    });

    if (!result) {
      throw new Error('Failed to create action');
    }
    await this.recheckVarroaAlerts(hive, filter.userId, type);

    // Get user preferences for the response
    const userPreferences = await this.getUserPreferencesWithFallback(
      filter.userId,
    );

    return this.mapPrismaToDto(result, userPreferences);
  }

  /**
   * Updates an existing action
   * @param actionId The ID of the action to update
   * @param updateActionDto The action data to update
   * @param apiaryId The apiary ID for authorization
   * @param userId The user ID for authorization
   * @returns The updated action
   */
  async updateAction(
    actionId: string,
    updateActionDto: UpdateAction,
    filter: ApiaryScopeFilter,
  ): Promise<ActionResponse> {
    // The user must be able to write to the action's hive's apiary.
    const existingAction = await this.prisma.action.findFirst({
      where: {
        id: actionId,
        hive: { apiary: apiaryWriteScope(filter) },
      },
      include: ACTION_INCLUDE,
    });

    if (!existingAction) {
      throw new ForbiddenException('Action not found or access denied');
    }

    // A split is a structural, paired record (mother + daughter share a
    // splitId). Only date and notes are editable, and the date is kept in sync
    // on both sides — replacing its details would silently destroy the split
    // record, so type/details changes are ignored here.
    if ((existingAction.type as ActionType) === ActionType.SPLIT) {
      return this.updateSplitActionPair(
        existingAction,
        updateActionDto,
        filter.userId,
      );
    }
    // Same for a combine (survivor + absorbed share a combineId).
    if ((existingAction.type as ActionType) === ActionType.COMBINE) {
      return this.updateCombineActionPair(
        existingAction,
        updateActionDto,
        filter.userId,
      );
    }

    const { type, details, date } = updateActionDto;
    if (type) assertCreatableActionType(type);
    const notes = actionNotes(updateActionDto.notes, details);
    // Moving only the date must not put it past the stored end either.
    assertTreatmentEndsAfterStart(
      date ? new Date(date) : existingAction.date,
      details
        ? treatmentEndDate(details)
        : existingAction.treatmentAction?.endDate,
    );

    // Use transaction to update action and related details
    const result = await this.prisma.$transaction(async (tx) => {
      // Update the base action
      const _updatedAction = await tx.action.update({
        where: { id: actionId },
        data: {
          ...(type && { type }),
          ...(notes !== undefined && { notes }),
          ...(date && { date: new Date(date) }),
        },
      });

      // Handle type-specific details
      const _newType = type || existingAction.type;

      // If type changed or details provided, delete old details and create new ones
      if (type && type !== (existingAction.type as ActionType)) {
        // Delete old type-specific details
        await this.deleteActionDetails(actionId, tx);
      }

      // Update or create type-specific details if provided
      if (details) {
        // Delete existing details for the current type (to replace them)
        await this.deleteActionDetails(actionId, tx);

        // Create new details
        await this.createActionDetails(actionId, details, tx, filter.userId);
      }

      // Re-derive the hive's live status if this action is or was a status
      // change (e.g. its date/toStatus changed, or it stopped being one).
      const involvesStatusChange =
        _newType === ActionType.STATUS_CHANGE ||
        (existingAction.type as ActionType) === ActionType.STATUS_CHANGE;
      if (involvesStatusChange && existingAction.hiveId) {
        await this.recomputeHiveStatusFromChanges(existingAction.hiveId, tx);
      }

      // Fetch the complete updated action with relations
      return await tx.action.findUnique({
        where: { id: actionId },
        include: ACTION_INCLUDE,
      });
    });

    if (!result) {
      throw new Error('Failed to update action');
    }
    await this.recheckVarroaAlerts(
      { id: existingAction.hiveId },
      filter.userId,
      existingAction.type,
      type,
    );

    // Get user preferences for the response
    const userPreferences = await this.getUserPreferencesWithFallback(
      filter.userId,
    );

    return this.mapPrismaToDto(result, userPreferences);
  }

  /**
   * Updates a SPLIT action: applies date/notes to the edited side, mirrors the
   * date onto the counterpart action (same splitId), and shifts the un-completed
   * follow-up reminder by the same delta so it stays `followUpDays` after the
   * split. Frames/queen details are immutable — reverting a split is the undo
   * endpoint's job.
   */
  private async updateSplitActionPair(
    existingAction: ActionWithRelations,
    updateActionDto: UpdateAction,
    userId: string,
  ): Promise<ActionResponse> {
    const { notes, date } = updateActionDto;
    const newDate = date ? new Date(date) : null;
    const splitId = existingAction.splitAction?.splitId;

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.action.update({
        where: { id: existingAction.id },
        data: {
          ...(notes !== undefined && { notes }),
          ...(newDate && { date: newDate }),
        },
      });

      if (newDate && splitId) {
        // Mirror the event date onto the other half of the pair.
        const counterpart = await tx.action.findFirst({
          where: {
            splitAction: { splitId },
            id: { not: existingAction.id },
          },
          select: { id: true, hiveId: true },
        });
        if (counterpart) {
          await tx.action.update({
            where: { id: counterpart.id },
            data: { date: newDate },
          });
        }

        // The daughter colony came into existence at the split, so its
        // installation date follows the (corrected) split date.
        const daughterHiveId =
          existingAction.splitAction?.role === 'NEW'
            ? existingAction.hiveId
            : counterpart?.hiveId;
        if (daughterHiveId) {
          await tx.hive.updateMany({
            where: { id: daughterHiveId },
            data: { installationDate: newDate },
          });
        }

        // So do the moves of the queens involved, and the status of a queen the
        // split added, unless it has changed since.
        await this.queenMovements.redate(tx, { splitId }, newDate);
        const newQueenId = existingAction.splitAction?.newQueenId;
        if (newQueenId) {
          await tx.queen.updateMany({
            where: { id: newQueenId, statusChangedAt: existingAction.date },
            data: { statusChangedAt: newDate },
          });
        }

        // Shift the follow-up reminder (it lives on the queenless side — one of
        // the two hives) by the same amount the split moved.
        const deltaMs = newDate.getTime() - existingAction.date.getTime();
        if (deltaMs !== 0) {
          const hiveIds = [existingAction.hiveId, counterpart?.hiveId].filter(
            (id): id is string => !!id,
          );
          const todo = await tx.todo.findFirst({
            where: {
              hiveId: { in: hiveIds },
              title: SPLIT_FOLLOWUP_TITLE,
              completed: false,
            },
          });
          if (todo?.dueDate) {
            await tx.todo.update({
              where: { id: todo.id },
              data: { dueDate: new Date(todo.dueDate.getTime() + deltaMs) },
            });
          }
        }
      }

      return tx.action.findUnique({
        where: { id: existingAction.id },
        include: ACTION_INCLUDE,
      });
    });

    if (!result) {
      throw new Error('Failed to update action');
    }

    const userPreferences = await this.getUserPreferencesWithFallback(userId);
    return this.mapPrismaToDto(result, userPreferences);
  }

  /**
   * Updates a COMBINE action: applies date/notes to the edited side and mirrors
   * the date onto the counterpart action (same combineId). Queen/box details
   * are immutable. Re-dating the pair can reorder it against status changes,
   * so the absorbed hive's status is re-derived.
   */
  private async updateCombineActionPair(
    existingAction: ActionWithRelations,
    updateActionDto: UpdateAction,
    userId: string,
  ): Promise<ActionResponse> {
    const { notes, date } = updateActionDto;
    const newDate = date ? new Date(date) : null;
    const combineId = existingAction.combineAction?.combineId;

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.action.update({
        where: { id: existingAction.id },
        data: {
          ...(notes !== undefined && { notes }),
          ...(newDate && { date: newDate }),
        },
      });

      if (newDate && combineId) {
        const pair = await tx.action.findMany({
          where: { combineAction: { combineId } },
          select: { id: true, hiveId: true, combineAction: true },
        });
        await tx.action.updateMany({
          where: { id: { in: pair.map((a) => a.id) } },
          data: { date: newDate },
        });
        await this.queenMovements.redate(tx, { combineId }, newDate);
        const absorbedHiveId = pair.find(
          (a) => a.combineAction?.role === 'ABSORBED',
        )?.hiveId;
        if (absorbedHiveId) {
          await this.recomputeHiveStatusFromChanges(absorbedHiveId, tx);
        }
      }

      return tx.action.findUnique({
        where: { id: existingAction.id },
        include: ACTION_INCLUDE,
      });
    });

    if (!result) {
      throw new Error('Failed to update action');
    }

    const userPreferences = await this.getUserPreferencesWithFallback(userId);
    return this.mapPrismaToDto(result, userPreferences);
  }

  /**
   * Deletes an existing action
   * @param actionId The ID of the action to delete
   * @param apiaryId The apiary ID for authorization
   * @param userId The user ID for authorization
   */
  async deleteAction(
    actionId: string,
    filter: ApiaryScopeFilter,
  ): Promise<void> {
    // The user must be able to write to the action's hive's apiary.
    const existingAction = await this.prisma.action.findFirst({
      where: {
        id: actionId,
        hive: { apiary: apiaryWriteScope(filter) },
      },
    });

    if (!existingAction) {
      throw new ForbiddenException('Action not found or access denied');
    }

    // Delete action and related details in transaction
    await this.prisma.$transaction(async (tx) => {
      // A split is recorded as a matched pair (mother + daughter). Deleting one
      // side alone would leave a half-logged event, so remove both timeline
      // entries. Like every other action delete this only removes the log —
      // hives/frames/queen stay as they are; reverting the split itself is the
      // undo endpoint's job.
      if ((existingAction.type as ActionType) === ActionType.SPLIT) {
        const split = await tx.splitAction.findUnique({
          where: { actionId },
          select: { splitId: true },
        });
        if (split) {
          const pair = await tx.action.findMany({
            where: { splitAction: { splitId: split.splitId } },
            select: { id: true },
          });
          await tx.splitAction.deleteMany({
            where: { splitId: split.splitId },
          });
          await this.queenMovements.unlink(tx, { splitId: split.splitId });
          await tx.action.deleteMany({
            where: { id: { in: pair.map((a) => a.id) } },
          });
          return;
        }
      }

      // A combine is likewise a pair (survivor + absorbed). Deleting it only
      // removes the record: the absorbed hive stays archived, queens and boxes
      // stay where they are (there is no combine undo).
      if ((existingAction.type as ActionType) === ActionType.COMBINE) {
        const combine = await tx.combineAction.findUnique({
          where: { actionId },
          select: { combineId: true },
        });
        if (combine) {
          const pair = await tx.action.findMany({
            where: { combineAction: { combineId: combine.combineId } },
            select: { id: true },
          });
          await tx.combineAction.deleteMany({
            where: { combineId: combine.combineId },
          });
          await this.queenMovements.unlink(tx, {
            combineId: combine.combineId,
          });
          await tx.action.deleteMany({
            where: { id: { in: pair.map((a) => a.id) } },
          });
          return;
        }
      }

      // Delete type-specific details
      await this.deleteActionDetails(actionId, tx);

      // Delete the action
      await tx.action.delete({
        where: { id: actionId },
      });

      // Removing a status change may change which one is newest.
      if (
        (existingAction.type as ActionType) === ActionType.STATUS_CHANGE &&
        existingAction.hiveId
      ) {
        await this.recomputeHiveStatusFromChanges(existingAction.hiveId, tx);
      }
    });

    await this.recheckVarroaAlerts(
      { id: existingAction.hiveId },
      filter.userId,
      existingAction.type,
    );
  }

  /**
   * Helper to delete type-specific action details
   */
  private async deleteActionDetails(
    actionId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.feedingAction.deleteMany({ where: { actionId } });
    await tx.treatmentAction.deleteMany({ where: { actionId } });
    await tx.frameAction.deleteMany({ where: { actionId } });
    await tx.harvestAction.deleteMany({ where: { actionId } });
    await tx.boxConfigurationAction.deleteMany({ where: { actionId } });
    await tx.maintenanceAction.deleteMany({ where: { actionId } });
    await tx.statusChangeAction.deleteMany({ where: { actionId } });
    await tx.splitAction.deleteMany({ where: { actionId } });
    await tx.combineAction.deleteMany({ where: { actionId } });
    await tx.varroaCountAction.deleteMany({ where: { actionId } });
    await tx.varroaControlAction.deleteMany({ where: { actionId } });
  }

  // Prisma-to-Domain Transformation Function
  mapPrismaToDto(
    prismaAction: ActionWithRelations,
    userPreferences?: UserPreferences | null,
  ): ActionResponse {
    const base = {
      id: prismaAction.id,
      hiveId: prismaAction.hiveId,
      inspectionId: prismaAction.inspectionId,
      harvestId: prismaAction.harvestId,
      date: prismaAction.date.toISOString(),
      notes: prismaAction.notes || undefined,
      createdByUserName:
        prismaAction.createdByUser?.name || prismaAction.createdByUser?.email,
    };

    const unitPreference = userPreferences?.units || 'metric';
    switch (prismaAction.type as ActionType) {
      case ActionType.FEEDING: {
        if (!prismaAction.feedingAction) {
          this.logger.warn(
            `Feeding action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }

        // Convert volume units for feeding actions
        let convertedAmount = prismaAction.feedingAction.amount;
        let convertedUnit = prismaAction.feedingAction.unit;

        // Assume stored values are in metric units (L/ml)
        if (
          prismaAction.feedingAction.unit === 'L' ||
          prismaAction.feedingAction.unit === 'ml'
        ) {
          const volumeInLiters =
            prismaAction.feedingAction.unit === 'ml'
              ? prismaAction.feedingAction.amount / 1000
              : prismaAction.feedingAction.amount;
          const converted = this.convertVolumeForUser(
            volumeInLiters,
            unitPreference,
          );
          convertedAmount = converted.value;
          convertedUnit = converted.unit;
        }

        return {
          ...base,
          type: ActionType.FEEDING,
          details: {
            type: ActionType.FEEDING,
            feedType: prismaAction.feedingAction.feedType,
            amount: convertedAmount,
            unit: convertedUnit,
            concentration:
              prismaAction.feedingAction.concentration || undefined,
            // v2 fields pass through untouched (entered values are shown as
            // typed; unit-preference formatting happens in the frontend).
            feedTypeId: prismaAction.feedingAction.feedTypeId ?? undefined,
            enteredAmount:
              prismaAction.feedingAction.enteredAmount ?? undefined,
            enteredUnit:
              (prismaAction.feedingAction.enteredUnit as
                'g' | 'kg' | 'ml' | 'l' | null) ?? undefined,
            amountG: prismaAction.feedingAction.amountG ?? undefined,
            density: prismaAction.feedingAction.density ?? undefined,
            sugarContent: prismaAction.feedingAction.sugarContent ?? undefined,
            sugarG: prismaAction.feedingAction.sugarG ?? undefined,
            waterAddedMl: prismaAction.feedingAction.waterAddedMl ?? undefined,
          },
        };
      }

      case ActionType.TREATMENT: {
        if (!prismaAction.treatmentAction) {
          this.logger.warn(
            `Treatment action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }

        // Convert units for treatments if they use volume or weight
        // Quantity can be null for treatments that don't require it (e.g., fumigation)
        let convertedQuantity: number | null =
          prismaAction.treatmentAction.quantity;
        let convertedTreatmentUnit = prismaAction.treatmentAction.unit;

        // Only convert if quantity is not null
        if (convertedQuantity !== null) {
          if (
            prismaAction.treatmentAction.unit === 'L' ||
            prismaAction.treatmentAction.unit === 'ml'
          ) {
            const volumeInLiters =
              prismaAction.treatmentAction.unit === 'ml'
                ? convertedQuantity / 1000
                : convertedQuantity;
            const converted = this.convertVolumeForUser(
              volumeInLiters,
              unitPreference,
            );
            convertedQuantity = converted.value;
            convertedTreatmentUnit = converted.unit;
          } else if (prismaAction.treatmentAction.unit === 'g') {
            // Use mass conversion for grams (g → oz for imperial)
            const converted = this.convertMassForUser(
              convertedQuantity,
              unitPreference,
            );
            convertedQuantity = converted.value;
            convertedTreatmentUnit = converted.unit;
          }
          // 'pcs' unit passes through unchanged - no conversion needed
        }

        return {
          ...base,
          type: ActionType.TREATMENT,
          details: {
            type: ActionType.TREATMENT,
            product: prismaAction.treatmentAction.product,
            productId: prismaAction.treatmentAction.productId ?? undefined,
            quantity: convertedQuantity,
            unit: convertedTreatmentUnit,
            duration: prismaAction.treatmentAction.duration ?? undefined,
            endDate: prismaAction.treatmentAction.endDate?.toISOString(),
            batchNumber: prismaAction.treatmentAction.batchNumber ?? undefined,
            supplier: prismaAction.treatmentAction.supplier ?? undefined,
            prescriptionNumber:
              prismaAction.treatmentAction.prescriptionNumber ?? undefined,
            prescribingVet:
              prismaAction.treatmentAction.prescribingVet ?? undefined,
            miteCountMethod:
              prismaAction.treatmentAction.miteCountMethod ?? undefined,
            miteCountBefore:
              prismaAction.treatmentAction.miteCountBefore ?? undefined,
            miteCountAfter:
              prismaAction.treatmentAction.miteCountAfter ?? undefined,
            miteSampleSize:
              prismaAction.treatmentAction.miteSampleSize ?? undefined,
          },
        };
      }

      case ActionType.FRAME:
        if (!prismaAction.frameAction) {
          this.logger.warn(
            `Frame action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.FRAME,
          details: {
            type: ActionType.FRAME,
            quantity: prismaAction.frameAction.quantity,
          },
        };

      case ActionType.HARVEST: {
        if (!prismaAction.harvestAction) {
          this.logger.warn(
            `Harvest action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }

        // Convert weight units for harvest actions
        let convertedHarvestAmount = prismaAction.harvestAction.amount;
        let convertedHarvestUnit = prismaAction.harvestAction.unit;

        if (
          prismaAction.harvestAction.unit === 'kg' ||
          prismaAction.harvestAction.unit === 'lb'
        ) {
          const weightInKg =
            prismaAction.harvestAction.unit === 'lb'
              ? prismaAction.harvestAction.amount / 2.20462
              : prismaAction.harvestAction.amount;
          const converted = this.convertWeightForUser(
            weightInKg,
            unitPreference,
          );
          convertedHarvestAmount = converted.value;
          convertedHarvestUnit = converted.unit;
        }

        return {
          ...base,
          type: ActionType.HARVEST,
          details: {
            type: ActionType.HARVEST,
            amount: convertedHarvestAmount,
            unit: convertedHarvestUnit,
          },
        };
      }

      case ActionType.MAINTENANCE:
        if (!prismaAction.maintenanceAction) {
          this.logger.warn(
            `Maintenance action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.MAINTENANCE,
          details: {
            type: ActionType.MAINTENANCE as const,
            component: prismaAction.maintenanceAction.component as
              'BOX' | 'BOTTOM_BOARD' | 'COVER',
            status: prismaAction.maintenanceAction.status as
              'CLEANED' | 'REPLACED',
          },
        };

      case ActionType.VARROA_COUNT:
        if (!prismaAction.varroaCountAction) {
          this.logger.warn(
            `Varroa count action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.VARROA_COUNT,
          details: {
            type: ActionType.VARROA_COUNT,
            method: prismaAction.varroaCountAction.method,
            mites: prismaAction.varroaCountAction.mites,
            sampleSize: prismaAction.varroaCountAction.sampleSize,
            days: prismaAction.varroaCountAction.days,
          },
        };

      case ActionType.VARROA_CONTROL:
        if (!prismaAction.varroaControlAction) {
          this.logger.warn(
            `Varroa control action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.VARROA_CONTROL,
          details: {
            type: ActionType.VARROA_CONTROL,
            method: prismaAction.varroaControlAction.method,
            frames: prismaAction.varroaControlAction.frames,
            days: prismaAction.varroaControlAction.days,
          },
        };

      case ActionType.NOTE:
        return {
          ...base,
          type: ActionType.NOTE,
          details: {
            type: ActionType.NOTE,
            content: prismaAction.notes || '',
          },
        };

      case ActionType.STATUS_CHANGE:
        if (!prismaAction.statusChangeAction) {
          this.logger.warn(
            `Status change action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.STATUS_CHANGE,
          details: {
            type: ActionType.STATUS_CHANGE,
            fromStatus:
              (prismaAction.statusChangeAction
                .fromStatus as HiveStatus | null) ?? undefined,
            toStatus: prismaAction.statusChangeAction.toStatus as HiveStatus,
          },
        };

      case ActionType.SPLIT:
        if (!prismaAction.splitAction) {
          this.logger.warn(
            `Split action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.SPLIT,
          details: {
            type: ActionType.SPLIT,
            splitId: prismaAction.splitAction.splitId,
            role: prismaAction.splitAction.role as 'SOURCE' | 'NEW',
            counterpartHiveId:
              prismaAction.splitAction.counterpartHiveId ?? undefined,
            framesMoved: prismaAction.splitAction.framesMoved,
            queenDisposition: prismaAction.splitAction.queenDisposition as
              'STAYED_WITH_SOURCE' | 'MOVED_TO_NEW' | 'NEW_IS_QUEENLESS',
            queenSource: prismaAction.splitAction
              .queenSource as SplitQueenSource | null,
          },
        };

      case ActionType.COMBINE: {
        const combine = prismaAction.combineAction;
        if (!combine) {
          this.logger.warn(
            `Combine action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.COMBINE,
          details: {
            type: ActionType.COMBINE,
            combineId: combine.combineId,
            role: combine.role as CombineRole,
            counterpartHiveId: combine.counterpartHiveId ?? undefined,
            keptQueenId: combine.keptQueenId,
            otherQueenId: combine.otherQueenId,
            otherQueenFate: combine.otherQueenFate as OtherQueenFate | null,
            boxesMoved: combine.boxesMoved,
          },
        };
      }

      case ActionType.BOX_CONFIGURATION:
        if (!prismaAction.boxConfigurationAction) {
          this.logger.warn(
            `Box configuration action details missing for action ${prismaAction.id}`,
          );
          return {
            ...base,
            type: ActionType.OTHER,
            details: { type: ActionType.OTHER },
          };
        }
        return {
          ...base,
          type: ActionType.BOX_CONFIGURATION,
          details: {
            type: ActionType.BOX_CONFIGURATION as const,
            boxesAdded: prismaAction.boxConfigurationAction.boxesAdded,
            boxesRemoved: prismaAction.boxConfigurationAction.boxesRemoved,
            framesAdded: prismaAction.boxConfigurationAction.framesAdded,
            framesRemoved: prismaAction.boxConfigurationAction.framesRemoved,
            totalBoxes: prismaAction.boxConfigurationAction.totalBoxes,
            totalFrames: prismaAction.boxConfigurationAction.totalFrames,
            boxes: (() => {
              const parsed = boxesSchema.safeParse(
                prismaAction.boxConfigurationAction.boxes,
              );
              return parsed.success ? (parsed.data ?? undefined) : undefined;
            })(),
            // Only changes with an undo snapshot expose their result layout.
            appliedLayout: parseBoxSnapshots(
              prismaAction.boxConfigurationAction.previousBoxes,
            )
              ? parseBoxSnapshots(
                  prismaAction.boxConfigurationAction.appliedBoxes,
                )
              : undefined,
          },
        };

      default:
        return {
          ...base,
          type: ActionType.OTHER,
          details: {
            type: ActionType.OTHER,
          },
        };
    }
  }
}
