import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { Measurement, Observation, Prisma } from '@/prisma/client';
import { MetricsService } from '../metrics/metrics.service';
import { PrometheusService } from '../health/prometheus/prometheus.service';
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import {
  apiaryAccessWhere,
  apiaryReadScope,
  apiaryWriteScope,
  createOrGetExisting,
} from '../common';
import { ActionsService } from '../actions/actions.service';
import { CustomLoggerService } from '../logger/logger.service';
import { InspectionCreatedEvent } from '../events/hive.events';
import { InspectionStatusUpdaterService } from './inspection-status-updater.service';
import { InspectionAudioService } from '../inspection-audio/inspection-audio.service';
import { PhotosService } from '../photos/photos.service';
import { safeJsonParse } from '../utils/safe-json-parse';
import {
  applyBoxConfiguration,
  captureBoxConfiguration,
  recordAppliedLayout,
  revertBoxConfiguration,
} from './inspection-box-config';
import { getStoredOrCalculatedScore } from '../utils/score-utils';
import { z } from 'zod';
import { Logger } from 'winston';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';

type InspectionWithIncludes = Prisma.InspectionGetPayload<{
  include: {
    observations: true;
    measurements: true;
    notes: true;
    actions: {
      include: {
        feedingAction: true;
        treatmentAction: true;
        frameAction: true;
        harvestAction: true;
        boxConfigurationAction: true;
        maintenanceAction: true;
        statusChangeAction: true;
        splitAction: true;
        combineAction: true;
        createdByUser: { select: { name: true; email: true } };
      };
    };
    hive: {
      select: {
        name: true;
        apiary: {
          select: {
            settings: true;
          };
        };
      };
    };
    createdByUser: {
      select: {
        name: true;
        email: true;
      };
    };
  };
}>;
import {
  ActionType,
  CreateAction,
  CreateInspection,
  CreateInspectionResponse,
  InspectionFilter,
  InspectionResponse,
  InspectionStatus,
  ObservationSchemaType,
  UpdateInspection,
  UpdateInspectionResponse,
  BroodPatternType,
  AdditionalObservationType,
  ReminderObservationType,
  ScoreResult,
  parseApiaryInspectionType,
  calculateScores,
  WeightReading,
  WeightReadingResponse,
  WEIGHT_METRIC,
} from 'shared-schemas';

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
  createdByUser: { select: { name: true, email: true } },
};

/**
 * Common include structure for inspection queries (used in findAll, findOne, findOverdue, findDueToday).
 * Centralized to avoid duplication and ensure consistency across all inspection query methods.
 */
const INSPECTION_INCLUDE = {
  observations: true,
  measurements: true,
  notes: true,
  actions: {
    include: ACTION_INCLUDE,
  },
  hive: {
    select: {
      name: true,
      apiary: {
        select: {
          settings: true,
        },
      },
    },
  },
  createdByUser: { select: { name: true, email: true } },
} as const;

@Injectable()
export class InspectionsService {
  private readonly stringArraySchema = z.array(z.string());

  constructor(
    private readonly prisma: PrismaService,
    private readonly metricService: MetricsService,
    private readonly prometheus: PrometheusService,
    private readonly actionsService: ActionsService,
    private readonly logger: CustomLoggerService,
    private readonly eventEmitter: EventEmitter2,
    private readonly inspectionStatusUpdater: InspectionStatusUpdaterService,
    @Inject(forwardRef(() => InspectionAudioService))
    private readonly audioService: InspectionAudioService,
    private readonly photosService: PhotosService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly winstonLogger: Logger,
  ) {}

  /**
   * Sums the net frame quantity (added - removed) across all FRAME actions in an
   * incoming actions payload. Returns 0 when there are no frame actions.
   */
  private sumFrameActionDelta(actions?: CreateAction[]): number {
    if (!actions || actions.length === 0) return 0;
    return actions.reduce((sum, action) => {
      if (action.details?.type === ActionType.FRAME) {
        return sum + action.details.quantity;
      }
      return sum;
    }, 0);
  }

  /**
   * Returns the net frame delta that has already been persisted for an
   * inspection (sum of its stored FrameAction quantities).
   */
  private async getInspectionFrameDelta(
    tx: Prisma.TransactionClient,
    inspectionId: string,
  ): Promise<number> {
    const frameActions = await tx.frameAction.findMany({
      where: { action: { inspectionId } },
      select: { quantity: true },
    });
    return frameActions.reduce((sum, fa) => sum + fa.quantity, 0);
  }

  /**
   * Applies a signed frame delta to a hive's brood boxes, keeping the stored
   * frame counts in sync with frame (Rähmchen) actions. Frames are added to /
   * removed from the topmost brood box first, respecting each box's
   * maxFrameCount and never dropping below zero. Any surplus that cannot fit
   * within capacity is added to the last brood box so the recorded change is
   * never silently lost.
   */
  private async applyFrameDeltaToBroodBoxes(
    tx: Prisma.TransactionClient,
    hiveId: string,
    delta: number,
  ): Promise<void> {
    if (!delta) return;

    const broodBoxes = await tx.box.findMany({
      where: { hiveId, type: 'BROOD' },
      orderBy: { position: 'asc' },
    });
    if (broodBoxes.length === 0) return;

    let remaining = delta;
    // Process from the topmost brood box (highest position) downward.
    const ordered = [...broodBoxes].reverse();
    for (const box of ordered) {
      if (remaining === 0) break;
      if (remaining > 0) {
        const capacity = Math.max(0, box.maxFrameCount - box.frameCount);
        const add = Math.min(capacity, remaining);
        if (add > 0) {
          await tx.box.update({
            where: { id: box.id },
            data: { frameCount: box.frameCount + add },
          });
          remaining -= add;
        }
      } else {
        const removable = Math.min(box.frameCount, -remaining);
        if (removable > 0) {
          await tx.box.update({
            where: { id: box.id },
            data: { frameCount: box.frameCount - removable },
          });
          remaining += removable;
        }
      }
    }

    // If additions did not fully fit within capacity, place the surplus on the
    // last brood box so the recorded frame change is preserved.
    if (remaining > 0) {
      const lastBox = broodBoxes[broodBoxes.length - 1];
      await tx.box.update({
        where: { id: lastBox.id },
        data: { frameCount: { increment: remaining } },
      });
    }
  }

  /**
   * Creates an inspection. With a client-chosen id the call is safe to repeat:
   * a second attempt returns the stored inspection and leaves the hive's boxes
   * and frames alone.
   */
  async create(
    createInspectionDto: CreateInspection,
    filter: ApiaryScopeFilter,
  ): Promise<CreateInspectionResponse> {
    return createOrGetExisting({
      id: createInspectionDto.id,
      find: async (id) => {
        const stored = await this.prisma.inspection.findFirst({
          where: { id, hive: { apiary: apiaryWriteScope(filter) } },
          select: { id: true, hiveId: true, status: true, date: true },
        });
        return stored
          ? {
              id: stored.id,
              hiveId: stored.hiveId,
              status: stored.status as InspectionStatus,
              date: stored.date.toISOString(),
            }
          : null;
      },
      create: () => this.createNew(createInspectionDto, filter),
    });
  }

  private async createNew(
    createInspectionDto: CreateInspection,
    filter: ApiaryScopeFilter,
  ): Promise<CreateInspectionResponse> {
    // The user must be able to write to the hive's apiary.
    const hive = await this.prisma.hive.findFirst({
      where: {
        id: createInspectionDto.hiveId,
        apiary: apiaryWriteScope(filter),
      },
      select: {
        id: true,
        apiaryId: true,
        apiary: {
          select: {
            settings: true,
          },
        },
      },
    });

    if (!hive?.apiaryId) {
      throw new NotFoundException(
        `Hive with ID ${createInspectionDto.hiveId} not found or doesn't belong to this apiary`,
      );
    }
    const hiveApiaryId = hive.apiaryId;
    const {
      observations,
      notes,
      actions,
      weights,
      score: scoreOverride,
      ...inspectionData
    } = createInspectionDto;

    const created = await this.prisma.$transaction(
      async (tx): Promise<CreateInspectionResponse> => {
        const status =
          createInspectionDto.status ||
          (new Date(createInspectionDto.date) > new Date()
            ? 'SCHEDULED'
            : 'COMPLETED');

        const inspectionType = parseApiaryInspectionType(hive.apiary?.settings);
        const calculatedScore =
          observations && inspectionType !== 'subjective'
            ? calculateScores(observations)
            : null;
        const scoreData = this.getScoreData(
          scoreOverride,
          calculatedScore,
          false,
        );

        const inspection = await tx.inspection.create({
          data: {
            ...inspectionData,
            status: status,
            createdByUserId: filter.userId,
            ...scoreData,
            observations: {
              create: observations
                ? this.buildObservationRecords(observations)
                : [],
            },
          },
        });

        // Add notes if provided
        if (notes) {
          await tx.inspectionNote.create({
            data: {
              inspectionId: inspection.id,
              text: notes,
            },
          });
        }

        // Persist manual weight readings captured during the inspection
        if (weights && weights.length > 0) {
          await this.createWeightMeasurements(
            tx,
            inspection.hiveId,
            inspection.id,
            inspection.date,
            weights,
          );
        }

        // Add actions using ActionsService
        if (actions && actions.length > 0) {
          await this.actionsService.createActions(
            inspection.id,
            actions,
            tx,
            filter.userId,
          );

          // Box changes first: the layout replaces the boxes wholesale, and
          // frame actions are recorded on top of it.
          const trackLayout = await applyBoxConfiguration(
            tx,
            inspection.id,
            inspection.hiveId,
            actions,
            null,
          );

          // Keep the hive's brood-box frame counts in sync with frame actions
          await this.applyFrameDeltaToBroodBoxes(
            tx,
            inspection.hiveId,
            this.sumFrameActionDelta(actions),
          );

          if (trackLayout) {
            await recordAppliedLayout(tx, inspection.id, inspection.hiveId);
          }
        }

        // Emit event for new inspection
        this.eventEmitter.emit(
          'inspection.created',
          new InspectionCreatedEvent(
            inspection.hiveId,
            hiveApiaryId,
            filter.userId,
            inspection.id,
            inspection.date,
          ),
        );

        return {
          date: inspection.date.toISOString(),
          id: inspection.id,
          hiveId: inspection.hiveId,
          status: inspection.status as InspectionStatus,
        };
      },
    );

    this.prometheus.incrementInspectionsCreated();
    return created;
  }

  async findAll(
    filter: InspectionFilter & ApiaryScopeFilter,
  ): Promise<InspectionResponse[]> {
    await this.inspectionStatusUpdater.checkAndUpdateInspectionStatuses();

    const whereClause: Prisma.InspectionWhereInput = {
      hiveId: filter.hiveId ?? undefined,
      ...(filter.startDate || filter.endDate
        ? {
            date: {
              ...(filter.startDate && { gte: new Date(filter.startDate) }),
              ...(filter.endDate && { lte: new Date(filter.endDate) }),
            },
          }
        : {}),
      ...this.getApiaryFilter(filter),
    };

    const inspections = await this.prisma.inspection.findMany({
      where: whereClause,
      orderBy: {
        date: 'desc',
      },
      include: INSPECTION_INCLUDE,
    });

    return this.mapInspectionsToDto(inspections);
  }

  async findOne(
    id: string,
    filter: ApiaryScopeFilter,
  ): Promise<InspectionResponse | null> {
    const inspection = await this.prisma.inspection.findFirst({
      where: {
        id,
        hive: {
          apiary: filter.apiaryId
            ? { id: filter.apiaryId }
            : apiaryAccessWhere(filter.userId),
        },
      },
      include: INSPECTION_INCLUDE,
    });
    if (!inspection) {
      return null;
    }

    return this.mapInspectionsToDto([inspection])[0];
  }

  async update(
    id: string,
    updateInspectionDto: UpdateInspection,
    filter: ApiaryScopeFilter,
  ): Promise<UpdateInspectionResponse> {
    this.logger.debug({ message: 'Updating inspection', updateInspectionDto });
    // The user must be able to write to the inspection's hive's apiary.
    const inspection = await this.prisma.inspection.findFirst({
      where: {
        id,
        hive: { apiary: apiaryWriteScope(filter) },
      },
      select: {
        id: true,
        status: true,
        hiveId: true,
        hive: {
          select: {
            apiary: {
              select: {
                settings: true,
              },
            },
          },
        },
      },
    });

    if (!inspection) {
      throw new NotFoundException(
        `Inspection with ID ${id} not found or doesn't belong to this apiary`,
      );
    }
    const {
      observations,
      notes,
      actions,
      weights,
      score: scoreOverride,
      ...inspectionData
    } = updateInspectionDto;

    // Re-parenting the inspection requires write access to the target hive's
    // apiary as well.
    if (inspectionData.hiveId && inspectionData.hiveId !== inspection.hiveId) {
      const targetHive = await this.prisma.hive.findFirst({
        where: { id: inspectionData.hiveId, apiary: apiaryWriteScope(filter) },
        select: { id: true },
      });
      if (!targetHive) {
        throw new NotFoundException(
          `Hive with ID ${inspectionData.hiveId} not found or you cannot edit its apiary`,
        );
      }
    }

    return this.prisma.$transaction(
      async (tx): Promise<UpdateInspectionResponse> => {
        if (observations !== undefined) {
          await tx.observation.deleteMany({
            where: {
              inspectionId: id,
            },
          });
        }

        if (notes !== undefined) {
          await tx.inspectionNote.deleteMany({
            where: {
              inspectionId: id,
            },
          });

          if (notes) {
            await tx.inspectionNote.create({
              data: {
                inspectionId: id,
                text: notes,
              },
            });
          }
        }

        if (actions !== undefined) {
          // Capture the previously applied frame delta before the existing
          // frame actions are replaced, then apply only the difference so the
          // brood-box frame counts are not double-counted on re-save.
          const previousFrameDelta = await this.getInspectionFrameDelta(tx, id);
          // Likewise keep the box change saved earlier (and its undo data),
          // which replacing the actions would otherwise drop.
          const storedBoxConfig = await captureBoxConfiguration(
            tx,
            id,
            inspection.hiveId,
          );

          await this.actionsService.updateActions(
            id,
            actions,
            tx,
            filter.userId,
          );

          // Removing the box action only drops the record: the boxes stay.
          const trackLayout = await applyBoxConfiguration(
            tx,
            id,
            inspection.hiveId,
            actions,
            storedBoxConfig,
          );

          const nextFrameDelta = this.sumFrameActionDelta(actions);
          await this.applyFrameDeltaToBroodBoxes(
            tx,
            inspection.hiveId,
            nextFrameDelta - previousFrameDelta,
          );

          if (trackLayout) {
            await recordAppliedLayout(tx, id, inspection.hiveId);
          }
        }

        const status = updateInspectionDto.status;
        const inspectionType = parseApiaryInspectionType(
          inspection.hive.apiary?.settings,
        );
        const calculatedScore =
          observations && inspectionType !== 'subjective'
            ? calculateScores(observations)
            : null;
        const scoreUpdateData = this.getScoreData(
          scoreOverride,
          calculatedScore,
          false,
        );

        const updateData: Prisma.InspectionUpdateInput = {
          ...inspectionData,
          status: status ?? inspection.status,
          ...scoreUpdateData,
        };

        if (observations !== undefined) {
          updateData.observations = {
            create: this.buildObservationRecords(observations),
          };
        }

        const updated = await tx.inspection.update({
          where: { id },
          data: updateData,
        });

        // Replace weight readings when the payload includes them (delete-and-
        // recreate, mirroring how observations are handled above).
        if (weights !== undefined) {
          await tx.measurement.deleteMany({
            where: { inspectionId: id, metric: WEIGHT_METRIC },
          });
          await this.createWeightMeasurements(
            tx,
            inspection.hiveId,
            id,
            updated.date,
            weights,
          );
        }

        return {
          date: updated.date.toISOString(),
          id: updated.id,
          hiveId: updated.hiveId,
          isAllDay: updated.isAllDay,
          status: updated.status as InspectionStatus,
        };
      },
    );
  }

  /**
   * Deletes an inspection. With `revertHiveChanges`, the changes it made to
   * the hive's boxes are undone first: the box layout from before the
   * inspection is restored while the hive still matches what the inspection
   * left (this also covers its frame changes); otherwise only its frame-count
   * change is reverted.
   */
  async remove(
    id: string,
    filter: ApiaryScopeFilter,
    revertHiveChanges = false,
  ) {
    // The user must be able to write to the inspection's hive's apiary.
    const inspection = await this.prisma.inspection.findFirst({
      where: {
        id,
        hive: { apiary: apiaryWriteScope(filter) },
      },
    });

    if (!inspection) {
      throw new NotFoundException(
        `Inspection with ID ${id} not found or doesn't belong to this apiary`,
      );
    }

    // Delete files from S3 before transaction (outside DB transaction)
    await this.audioService.deleteAllForInspection(id);
    await this.photosService.deleteAllForInspection(id);

    return this.prisma.$transaction(async (tx) => {
      // Undo this inspection's hive changes before its actions are deleted.
      const boxesRestored =
        revertHiveChanges &&
        (await revertBoxConfiguration(tx, id, inspection.hiveId));
      if (revertHiveChanges && !boxesRestored) {
        const appliedFrameDelta = await this.getInspectionFrameDelta(tx, id);
        if (appliedFrameDelta) {
          await this.applyFrameDeltaToBroodBoxes(
            tx,
            inspection.hiveId,
            -appliedFrameDelta,
          );
        }
      }

      // Delete related actions first
      await this.actionsService.deleteActions(id, tx);

      // Delete other related data
      await tx.observation.deleteMany({
        where: { inspectionId: id },
      });

      await tx.inspectionNote.deleteMany({
        where: { inspectionId: id },
      });

      // Audio records will be deleted by cascade

      // Delete the inspection
      await tx.inspection.delete({
        where: { id },
      });

      return `Inspection #${id} has been successfully removed`;
    });
  }

  async findOverdueInspections(
    filter: ApiaryScopeFilter,
  ): Promise<InspectionResponse[]> {
    await this.inspectionStatusUpdater.checkAndUpdateInspectionStatuses();

    const whereClause: Prisma.InspectionWhereInput = {
      status: InspectionStatus.OVERDUE,
      ...this.getApiaryFilter(filter),
    };

    const inspections = await this.prisma.inspection.findMany({
      where: whereClause,
      orderBy: {
        date: 'asc',
      },
      include: INSPECTION_INCLUDE,
    });

    return this.mapInspectionsToDto(inspections);
  }

  async findDueTodayInspections(
    filter: ApiaryScopeFilter,
  ): Promise<InspectionResponse[]> {
    await this.inspectionStatusUpdater.checkAndUpdateInspectionStatuses();

    const now = new Date();
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const tomorrow = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
    );

    const whereClause: Prisma.InspectionWhereInput = {
      status: InspectionStatus.SCHEDULED,
      date: {
        gte: today,
        lt: tomorrow,
      },
      ...this.getApiaryFilter(filter),
    };

    const inspections = await this.prisma.inspection.findMany({
      where: whereClause,
      orderBy: {
        date: 'asc',
      },
      include: INSPECTION_INCLUDE,
    });

    return this.mapInspectionsToDto(inspections);
  }

  /**
   * Persists manual weight readings captured during an inspection as
   * `Measurement` rows (metric = "weight"). Validates that any referenced box
   * belongs to the inspection's hive. Values are stored as received (canonical
   * kg); recordedAt defaults to the inspection date.
   */
  private async createWeightMeasurements(
    tx: Prisma.TransactionClient,
    hiveId: string,
    inspectionId: string,
    inspectionDate: Date,
    weights: WeightReading[],
  ): Promise<void> {
    if (!weights || weights.length === 0) return;

    const boxIds = [
      ...new Set(
        weights
          .map((w) => w.boxId)
          .filter((b): b is string => typeof b === 'string'),
      ),
    ];
    if (boxIds.length > 0) {
      const boxes = await tx.box.findMany({
        where: { id: { in: boxIds }, hiveId },
        select: { id: true },
      });
      const validBoxIds = new Set(boxes.map((b) => b.id));
      const invalid = boxIds.filter((id) => !validBoxIds.has(id));
      if (invalid.length > 0) {
        throw new BadRequestException(
          `Box(es) ${invalid.join(', ')} do not belong to hive ${hiveId}`,
        );
      }
    }

    await tx.measurement.createMany({
      data: weights.map((w) => ({
        hiveId,
        inspectionId,
        metric: WEIGHT_METRIC,
        value: w.value,
        unit: w.unit ?? 'kg',
        recordedAt: w.recordedAt ? new Date(w.recordedAt) : inspectionDate,
        source: 'inspection',
        boxId: w.boxId ?? null,
        side: w.side ?? null,
      })),
    });
  }

  private mapWeightsToDto(
    measurements: Measurement[],
  ): WeightReadingResponse[] {
    return measurements
      .filter((m) => m.metric === WEIGHT_METRIC)
      .sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime())
      .map((m) => ({
        id: m.id,
        value: m.value,
        unit: m.unit,
        boxId: m.boxId,
        side: m.side,
        recordedAt: m.recordedAt.toISOString(),
      }));
  }

  private buildObservationRecords(observations: ObservationSchemaType) {
    return [
      { type: 'strength', numericValue: observations?.strength },
      {
        type: 'capped_brood',
        numericValue: observations?.cappedBrood,
      },
      {
        type: 'uncapped_brood',
        numericValue: observations?.uncappedBrood,
      },
      {
        type: 'honey_stores',
        numericValue: observations?.honeyStores,
      },
      {
        type: 'pollen_stores',
        numericValue: observations?.pollenStores,
      },
      { type: 'queen_cells', numericValue: observations?.queenCells },
      { type: 'swarm_cells', booleanValue: observations?.swarmCells },
      {
        type: 'supersedure_cells',
        booleanValue: observations?.supersedureCells,
      },
      { type: 'queen_seen', booleanValue: observations?.queenSeen },
      { type: 'total_frames', numericValue: observations?.totalFrames },
      { type: 'eggs_frames', numericValue: observations?.eggsFrames },
      {
        type: 'uncapped_brood_frames',
        numericValue: observations?.uncappedBroodFrames,
      },
      {
        type: 'capped_brood_frames',
        numericValue: observations?.cappedBroodFrames,
      },
      {
        type: 'drone_brood_frames',
        numericValue: observations?.droneBroodFrames,
      },
      { type: 'pollen_frames', numericValue: observations?.pollenFrames },
      { type: 'nectar_frames', numericValue: observations?.nectarFrames },
      { type: 'honey_frames', numericValue: observations?.honeyFrames },
      { type: 'empty_frames', numericValue: observations?.emptyFrames },
      { type: 'brood_pattern', textValue: observations?.broodPattern },
      ...(observations?.additionalObservations?.map((obs) => ({
        type: `additional_${obs}`,
        booleanValue: true,
      })) || []),
      ...(observations?.reminderObservations?.map((obs) => ({
        type: `reminder_${obs}`,
        booleanValue: true,
      })) || []),
    ];
  }

  private getScoreData(
    scoreOverride: Partial<ScoreResult> | undefined,
    calculatedScore: ScoreResult | null,
    clearScore = false,
  ) {
    if (clearScore) {
      return {
        overallScore: null,
        populationScore: null,
        storesScore: null,
        queenScore: null,
        scoreWarnings: null,
        scoreConfidence: null,
      };
    }

    const finalScore = scoreOverride
      ? {
          overallScore: scoreOverride.overallScore,
          populationScore: scoreOverride.populationScore,
          storesScore: scoreOverride.storesScore,
          queenScore: scoreOverride.queenScore,
          warnings: calculatedScore?.warnings ?? [],
          confidence: calculatedScore?.confidence ?? 0,
        }
      : calculatedScore;

    return finalScore
      ? {
          overallScore: finalScore.overallScore,
          populationScore: finalScore.populationScore,
          storesScore: finalScore.storesScore,
          queenScore: finalScore.queenScore,
          scoreWarnings: JSON.stringify(finalScore.warnings),
          scoreConfidence: finalScore.confidence,
        }
      : {};
  }

  private getApiaryFilter(
    filter: ApiaryScopeFilter,
  ): Prisma.InspectionWhereInput {
    // Scope to the selected apiary when one is set, otherwise to every apiary
    // the user owns or is an active member of. Never fall through to an
    // unscoped query, which would leak other users' inspections.
    if (!filter.userId) {
      throw new ForbiddenException('User is not authenticated');
    }
    return { hive: { apiary: apiaryReadScope(filter) } };
  }

  private mapInspectionsToDto(
    inspections: InspectionWithIncludes[],
  ): InspectionResponse[] {
    return inspections.map((inspection): InspectionResponse => {
      const metrics = this.mapObservationsToDto(inspection.observations);
      const inspectionType = parseApiaryInspectionType(
        inspection.hive.apiary?.settings,
      );
      const score =
        inspectionType === 'subjective'
          ? undefined
          : getStoredOrCalculatedScore(
              inspection,
              metrics,
              (json: string) =>
                safeJsonParse(
                  json,
                  this.stringArraySchema,
                  this.winstonLogger,
                  'score warnings',
                ) ?? [],
            );

      const actions = inspection.actions.map((action) =>
        this.actionsService.mapPrismaToDto(action),
      );

      return {
        id: inspection.id,
        hiveId: inspection.hiveId,
        date: inspection.date.toISOString(),
        isAllDay: inspection.isAllDay,
        temperature: inspection.temperature ?? null,
        weatherConditions: inspection.weatherConditions ?? null,
        notes: inspection.notes?.[0]?.text ?? null,
        observations: metrics,
        weights: this.mapWeightsToDto(inspection.measurements),
        status: inspection.status as InspectionStatus,
        score,
        actions,
        createdByUserName:
          inspection.createdByUser?.name || inspection.createdByUser?.email,
      };
    });
  }

  mapObservationsToDto(observations: Observation[]): ObservationSchemaType {
    const observationsByType: Record<string, Observation> = observations.reduce(
      (acc, observation) => ({
        ...acc,
        [observation.type]: observation,
      }),
      {},
    );

    // Extract additional observations (badges/tags)
    const additionalObservations = observations
      .filter((obs) => obs.type.startsWith('additional_') && obs.booleanValue)
      .map(
        (obs) =>
          obs.type.replace('additional_', '') as AdditionalObservationType,
      );

    // Extract reminder observations
    const reminderObservations = observations
      .filter((obs) => obs.type.startsWith('reminder_') && obs.booleanValue)
      .map(
        (obs) => obs.type.replace('reminder_', '') as ReminderObservationType,
      );

    return {
      strength: observationsByType.strength?.numericValue ?? null,
      uncappedBrood: observationsByType.uncapped_brood?.numericValue ?? null,
      cappedBrood: observationsByType.capped_brood?.numericValue ?? null,
      honeyStores: observationsByType.honey_stores?.numericValue ?? null,
      pollenStores: observationsByType.pollen_stores?.numericValue ?? null,
      queenCells: observationsByType.queen_cells?.numericValue ?? null,
      swarmCells: observationsByType.swarm_cells?.booleanValue ?? null,
      supersedureCells:
        observationsByType.supersedure_cells?.booleanValue ?? null,
      queenSeen: observationsByType.queen_seen?.booleanValue ?? null,

      // Frame count observations
      totalFrames: observationsByType.total_frames?.numericValue ?? null,
      eggsFrames: observationsByType.eggs_frames?.numericValue ?? null,
      uncappedBroodFrames:
        observationsByType.uncapped_brood_frames?.numericValue ?? null,
      cappedBroodFrames:
        observationsByType.capped_brood_frames?.numericValue ?? null,
      droneBroodFrames:
        observationsByType.drone_brood_frames?.numericValue ?? null,
      pollenFrames: observationsByType.pollen_frames?.numericValue ?? null,
      nectarFrames: observationsByType.nectar_frames?.numericValue ?? null,
      honeyFrames: observationsByType.honey_frames?.numericValue ?? null,
      emptyFrames: observationsByType.empty_frames?.numericValue ?? null,

      // New observation types
      broodPattern:
        (observationsByType.brood_pattern?.textValue as BroodPatternType) ??
        null,
      additionalObservations:
        additionalObservations.length > 0 ? additionalObservations : undefined,
      reminderObservations:
        reminderObservations.length > 0 ? reminderObservations : undefined,
    };
  }
}
