import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { InspectionsService } from '../inspections/inspections.service';
import { MetricsService } from '../metrics/metrics.service';
import { QueenMovementService } from '../queens/queen-movement.service';
import { PrometheusService } from '../health/prometheus/prometheus.service';
import { FileUploadService } from '../storage/file-upload.service';
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import {
  apiaryAccessWhere,
  apiaryReadScope,
  apiaryWriteAccessWhere,
  apiaryWriteScope,
} from '../common';
import { CustomLoggerService } from '../logger/logger.service';
import { Box as PrismaBox } from '@/prisma/client';
import { HiveCreatedEvent, HiveUpdatedEvent } from '../events/hive.events';
import { OFF_LAYOUT, hiveStatusData } from './layout-position';
import {
  diffBoxLayouts,
  hasLayoutChanges,
  replaceHiveBoxes,
} from './box-layout';
import {
  CreateHive,
  UpdateHive,
  HiveResponse,
  HiveDetailResponse,
  UpdateHiveBoxes,
  BoxTypeEnum,
  HiveStatus,
  HiveFilter,
  UpdateHiveResponse,
  CreateHiveResponse,
  CURRENT_QUEEN_STATUSES,
  BoxVariantEnum,
  HiveSettings,
  parseApiaryInspectionType,
  parseApiarySettings,
} from 'shared-schemas';
import { safeJsonParse } from '../utils/safe-json-parse';
import { getStoredOrCalculatedScore } from '../utils/score-utils';
import { z } from 'zod';
import { Logger } from 'winston';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';

/** "+3 boxes"-style change fragment, or empty when there was no change. */
const signedCount = (count: number, sign: '+' | '-', unit: string) =>
  count > 0 ? `${sign}${count} ${unit}` : '';

@Injectable()
export class HiveService {
  private readonly stringArraySchema = z.array(z.string());

  constructor(
    private readonly prisma: PrismaService,
    private readonly inspectionService: InspectionsService,
    private readonly metricsService: MetricsService,
    private readonly prometheus: PrometheusService,
    private readonly fileUpload: FileUploadService,
    private readonly logger: CustomLoggerService,
    private readonly eventEmitter: EventEmitter2,
    private readonly queenMovements: QueenMovementService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly winstonLogger: Logger,
  ) {
    this.logger.setContext('HiveService');
  }

  private parseJsonArray(raw: string | null | undefined): string[] {
    return (
      safeJsonParse(
        raw,
        this.stringArraySchema,
        this.winstonLogger,
        'box configuration',
      ) ?? []
    );
  }

  private resolveStatusFilter(filter: HiveFilter): HiveStatus | undefined {
    if (filter.status) return filter.status;
    if (filter.includeInactive) return undefined;
    return HiveStatus.ACTIVE;
  }

  private async mapFeaturePhotoUrl(
    featurePhoto: { id: string; storageKey: string } | null,
  ): Promise<{
    featurePhotoId: string | null;
    featurePhotoUrl: string | null;
  }> {
    if (!featurePhoto) {
      return { featurePhotoId: null, featurePhotoUrl: null };
    }
    try {
      const { downloadUrl } = await this.fileUpload.getDownloadUrl(
        featurePhoto.storageKey,
      );
      return { featurePhotoId: featurePhoto.id, featurePhotoUrl: downloadUrl };
    } catch {
      return { featurePhotoId: featurePhoto.id, featurePhotoUrl: null };
    }
  }

  /**
   * The user must own, or be an active EDITOR/OWNER member of, the apiary a
   * hive is created in or moved to.
   */
  private async assertApiaryWritable(
    apiaryId: string,
    filter: ApiaryScopeFilter,
  ): Promise<void> {
    const apiary = await this.prisma.apiary.findFirst({
      where: { id: apiaryId, ...apiaryWriteAccessWhere(filter.userId) },
      select: { id: true },
    });
    if (!apiary) {
      throw new NotFoundException(
        `Apiary with id ${apiaryId} not found or you cannot edit it`,
      );
    }
  }

  async create(
    createHiveDto: CreateHive,
    filter: ApiaryScopeFilter,
  ): Promise<CreateHiveResponse> {
    // The target apiary is the one named in the body, falling back to the
    // selected apiary; either way the user must be able to write to it.
    const apiaryId = createHiveDto.apiaryId ?? filter.apiaryId;
    if (!apiaryId) {
      throw new BadRequestException('Select an apiary to create a hive');
    }
    this.logger.log(`Creating new hive in apiary ${apiaryId}`);
    await this.assertApiaryWritable(apiaryId, filter);

    // Apply default settings if not provided. Seasons are intentionally not
    // part of the defaults: a new hive inherits its apiary's season template
    // (or the built-in default feeding season) until it is customised.
    const defaultSettings = {
      inspection: {
        frequencyDays: 7,
        calendarEnabled: true,
      },
    };

    // Extract boxes from DTO if provided
    const { boxes, ...hiveData } = createHiveDto;

    // Create hive with boxes in a transaction if boxes are provided
    const result = await this.prisma.$transaction(async (prisma) => {
      const hive = await prisma.hive.create({
        data: {
          ...hiveData,
          apiaryId,
          settings: createHiveDto.settings || defaultSettings,
        },
        include: {
          apiary: {
            select: {
              userId: true,
            },
          },
        },
      });

      // Create boxes if provided
      if (boxes && boxes.length > 0) {
        await prisma.box.createMany({
          data: boxes.map((box) => {
            let addedAt: Date;
            if (box.addedAt instanceof Date) {
              addedAt = box.addedAt;
            } else if (box.addedAt) {
              addedAt = new Date(box.addedAt);
            } else {
              addedAt = new Date();
            }

            return {
              hiveId: hive.id,
              position: box.position,
              frameCount: box.frameCount,
              maxFrameCount: box.maxFrameCount || 10,
              hasExcluder: box.hasExcluder,
              type: box.type,
              variant: box.variant,
              frameSizeId: box.frameSizeId ?? null,
              color: box.color,
              addedAt,
              winterized: box.winterized ?? false,
              partitionCount: box.partitionCount ?? 0,
            };
          }),
        });
        this.logger.log(`Created ${boxes.length} boxes for hive ${hive.id}`);
      }

      return hive;
    });

    this.logger.log(`Hive created with ID: ${result.id}`);
    this.prometheus.incrementHivesCreated();

    // Emit event for new hive creation
    const userId = result.apiary?.userId || 'unknown';
    this.eventEmitter.emit(
      'hive.created',
      new HiveCreatedEvent(result.id, createHiveDto.apiaryId || '', userId),
    );

    return {
      id: result.id,
      status: result.status as HiveStatus,
    };
  }

  async findAll(
    filter: ApiaryScopeFilter & HiveFilter,
  ): Promise<HiveResponse[]> {
    this.logger.log(
      `Finding all hives for apiary ${filter.apiaryId ?? 'ALL'} and user ${filter.userId}`,
    );

    const includeConfig = {
      inspections: {
        where: {
          status: {
            not: 'SCHEDULED' as const,
          },
        },
        select: {
          date: true,
          overallScore: true,
          scoreWarnings: true,
          observations: {
            where: { type: { in: ['strength', 'total_frames'] } },
            select: { type: true, numericValue: true },
          },
        },
        orderBy: {
          date: 'desc' as const,
        },
        take: 2,
      },
      queens: {
        where: {
          status: { in: [...CURRENT_QUEEN_STATUSES] },
        },
        orderBy: {
          installedAt: 'desc' as const,
        },
        take: 1,
      },
      alerts: {
        where: {
          status: 'ACTIVE' as const,
        },
        orderBy: {
          createdAt: 'desc' as const,
        },
      },
      apiary: {
        select: {
          settings: true,
        },
      },
      ...(filter.includeBoxes && {
        boxes: {
          orderBy: {
            position: 'asc' as const,
          },
        },
      }),
      featurePhoto: { select: { id: true, storageKey: true } },
    };

    const hives = await this.prisma.hive.findMany({
      where: {
        apiary: apiaryReadScope(filter),
        status: this.resolveStatusFilter(filter),
      },
      include: includeConfig,
    });

    return Promise.all(
      hives.map(async (hive): Promise<HiveResponse> => {
        const featurePhotoFields = await this.mapFeaturePhotoUrl(
          hive.featurePhoto,
        );
        const baseHive = {
          id: hive.id,
          name: hive.name,
          apiaryId: hive.apiaryId || undefined,
          status: hive.status as HiveStatus,
          updatedAt: hive.updatedAt.toISOString(),
          notes: hive.notes || undefined,
          installationDate: hive.installationDate?.toISOString(),
          lastInspectionDate: hive.inspections[0]?.date?.toISOString(),
          lastInspectionStrength:
            hive.inspections[0]?.observations?.find(
              (o) => o.type === 'strength',
            )?.numericValue ?? null,
          lastInspectionTotalFrames:
            hive.inspections[0]?.observations?.find(
              (o) => o.type === 'total_frames',
            )?.numericValue ?? null,
          lastInspectionOverallScore: hive.inspections[0]?.overallScore ?? null,
          previousInspectionStrength:
            hive.inspections[1]?.observations?.find(
              (o) => o.type === 'strength',
            )?.numericValue ?? null,
          lastInspectionWarnings: this.parseJsonArray(
            hive.inspections[0]?.scoreWarnings,
          ),
          positionRow: hive.positionRow ?? undefined,
          positionCol: hive.positionCol ?? undefined,
          settings: (hive.settings as HiveSettings) || undefined,
          activeQueen:
            hive.queens.length > 0
              ? {
                  id: hive.queens[0].id,
                  hiveId: hive.queens[0].hiveId || undefined,
                  year: hive.queens[0].year || undefined,
                  source: hive.queens[0].source || undefined,
                  marking: hive.queens[0].marking || null,
                  color: hive.queens[0].color,
                  clipped: hive.queens[0].clipped,
                  status: hive.queens[0].status,
                  installedAt: hive.queens[0].installedAt?.toISOString(),
                }
              : null,
          alerts:
            hive.alerts?.map((alert) => ({
              id: alert.id,
              hiveId: alert.hiveId || undefined,
              type: alert.type,
              message: alert.message,
              severity: alert.severity,
              status: alert.status,
              metadata: alert.metadata as Record<string, string> | undefined,
              createdAt: alert.createdAt.toISOString(),
              updatedAt: alert.updatedAt.toISOString(),
            })) || [],
          ...featurePhotoFields,
        };

        // Add boxes if requested
        if (filter.includeBoxes && 'boxes' in hive) {
          return {
            ...baseHive,
            boxes: hive.boxes.map((box: PrismaBox) => ({
              id: box.id,
              position: box.position,
              frameCount: box.frameCount,
              maxFrameCount: box.maxFrameCount,
              hasExcluder: box.hasExcluder,
              type: box.type as BoxTypeEnum,
              variant: box.variant as BoxVariantEnum,
              frameSizeId: box.frameSizeId ?? undefined,
              color: box.color ?? undefined,
              addedAt: box.addedAt?.toISOString(),
              winterized: box.winterized,
              partitionCount: box.partitionCount,
            })),
          };
        }

        return baseHive;
      }),
    );
  }

  async findOne(
    id: string,
    filter: ApiaryScopeFilter,
  ): Promise<HiveDetailResponse> {
    this.logger.log(
      `Finding hive with ID: ${id} for apiary ${filter.apiaryId ?? 'ALL'} and user ${filter.userId}`,
    );
    const hive = await this.prisma.hive.findFirst({
      where: {
        id,
        // Single apiary, or any apiary the user can access in view-all mode.
        apiary: filter.apiaryId
          ? { id: filter.apiaryId }
          : apiaryAccessWhere(filter.userId),
      },
      include: {
        apiary: { select: { settings: true } },
        queens: {
          where: {
            status: { in: [...CURRENT_QUEEN_STATUSES] },
          },
          orderBy: {
            installedAt: 'desc',
          },
          take: 1,
        },
        boxes: {
          orderBy: {
            position: 'asc',
          },
          include: {
            frameSize: true,
          },
        },
        inspections: {
          where: {
            status: 'COMPLETED',
          },
          orderBy: {
            date: 'desc',
          },
          take: 1,
          include: {
            observations: true,
            actions: true,
          },
        },
        alerts: {
          where: {
            status: 'ACTIVE',
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        featurePhoto: { select: { id: true, storageKey: true } },
        // Split provenance: the mother this hive was split from, and any hives
        // split off from it.
        parentHive: { select: { id: true, name: true, status: true } },
        offspring: {
          select: { id: true, name: true, status: true },
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!hive) {
      this.logger.warn(
        `Hive with ID: ${id} not found or user doesn't have access`,
      );
      throw new NotFoundException();
    }
    this.logger.debug(`Found hive: ${hive.name} (ID: ${hive.id})`);

    const activeQueen = hive.queens.length > 0 ? hive.queens[0] : null;

    // Get the latest completed inspection (filtered at query level)
    const latestCompletedInspection = hive.inspections[0] ?? null;

    const inspectionType = parseApiaryInspectionType(hive.apiary?.settings);
    const score = (() => {
      if (inspectionType === 'subjective' || !latestCompletedInspection) {
        return undefined;
      }

      const metrics = this.inspectionService.mapObservationsToDto(
        latestCompletedInspection.observations,
      );
      const insp = latestCompletedInspection as Record<string, unknown>;

      return getStoredOrCalculatedScore(insp, metrics, (json: string) =>
        this.parseJsonArray(json),
      );
    })();
    const featurePhotoFields = await this.mapFeaturePhotoUrl(hive.featurePhoto);

    return {
      id: hive.id,
      name: hive.name,
      apiaryId: hive.apiaryId || undefined,
      status: hive.status as HiveStatus,
      updatedAt: hive.updatedAt.toISOString(),
      notes: hive.notes || undefined,
      installationDate:
        typeof hive.installationDate === 'string'
          ? hive.installationDate
          : hive.installationDate?.toISOString(),
      lastInspectionDate: latestCompletedInspection?.date?.toISOString(),
      settings: (hive.settings as HiveSettings) || undefined,
      inspectionType: parseApiaryInspectionType(hive.apiary?.settings),
      apiarySettings: parseApiarySettings(hive.apiary?.settings),
      ...featurePhotoFields,
      boxes: hive.boxes.map((box) => ({
        id: box.id,
        position: box.position,
        frameCount: box.frameCount,
        maxFrameCount: box.maxFrameCount,
        hasExcluder: box.hasExcluder,
        color: box.color ?? undefined,
        addedAt: box.addedAt?.toISOString(),
        type: box.type as BoxTypeEnum,
        variant: box.variant as BoxVariantEnum,
        frameSizeId: box.frameSizeId ?? undefined,
        frameSize:
          'frameSize' in box
            ? ((box as Record<string, unknown>).frameSize ?? undefined)
            : undefined,
        winterized: box.winterized,
        partitionCount: box.partitionCount,
      })),
      hiveScore: score ?? {
        overallScore: null,
        populationScore: null,
        storesScore: null,
        queenScore: null,
        warnings: [],
        confidence: 0,
      },
      activeQueen: activeQueen
        ? {
            id: activeQueen.id,
            hiveId: activeQueen.hiveId || undefined,
            marking: activeQueen.marking || null,
            color: activeQueen.color,
            clipped: activeQueen.clipped,
            year: activeQueen.year,
            status: activeQueen.status,
            source: activeQueen.source || undefined,
            installedAt: activeQueen.installedAt?.toISOString(),
          }
        : null,
      alerts:
        hive.alerts?.map((alert) => ({
          id: alert.id,
          hiveId: alert.hiveId || undefined,
          type: alert.type,
          message: alert.message,
          severity: alert.severity,
          status: alert.status,
          metadata: alert.metadata as Record<string, string> | undefined,
          createdAt: alert.createdAt.toISOString(),
          updatedAt: alert.updatedAt.toISOString(),
        })) || [],
      parentHiveId: hive.parentHiveId ?? undefined,
      parentHive: hive.parentHive
        ? {
            id: hive.parentHive.id,
            name: hive.parentHive.name,
            status: hive.parentHive.status as HiveStatus,
          }
        : undefined,
      offspring: hive.offspring.map((child) => ({
        id: child.id,
        name: child.name,
        status: child.status as HiveStatus,
      })),
    };
  }

  async update(
    id: string,
    updateHiveDto: UpdateHive,
    filter: ApiaryScopeFilter,
  ): Promise<UpdateHiveResponse> {
    this.logger.log(`Updating hive with ID: ${id}`);
    this.logger.debug(`Update data: ${JSON.stringify(updateHiveDto)}`);
    // The user must be able to write to the hive's current apiary.
    const hive = await this.prisma.hive.findFirst({
      where: { id, apiary: apiaryWriteScope(filter) },
    });

    if (!hive) {
      this.logger.warn(
        `Hive with ID: ${id} not found or doesn't belong to this apiary`,
      );
      throw new NotFoundException(
        `Hive with id ${id} not found or doesn't belong to this apiary`,
      );
    }

    const currentApiaryId = hive.apiaryId;
    if (!currentApiaryId) {
      throw new NotFoundException(`Hive with id ${id} has no apiary`);
    }

    // Moving the hive to another apiary requires write access to the target.
    const targetApiaryId = updateHiveDto.apiaryId ?? currentApiaryId;
    const changesApiary = targetApiaryId !== currentApiaryId;
    if (changesApiary) {
      await this.assertApiaryWritable(targetApiaryId, filter);
    }

    // Extract boxes and featurePhotoId from updateHiveDto to handle separately
    const {
      boxes: _,
      featurePhotoId,
      installationDate,
      status,
      ...hiveUpdateData
    } = updateHiveDto;

    const updatedHive = await this.prisma.hive.update({
      where: { id },
      data: {
        // The old cell means nothing in another apiary's layout, and the queens
        // go along to the new one.
        ...(changesApiary && {
          ...OFF_LAYOUT,
          queens: {
            updateMany: { where: {}, data: { apiaryId: targetApiaryId } },
          },
        }),
        ...hiveUpdateData,
        ...(status && hiveStatusData(status)),
        // A partial update (a layout move, a settings save) leaves the date alone.
        ...(installationDate !== undefined && {
          installationDate: new Date(installationDate),
        }),
        ...(featurePhotoId !== undefined && {
          featurePhotoId: featurePhotoId ?? null,
        }),
      },
      include: {
        queens: {
          where: {
            status: { in: [...CURRENT_QUEEN_STATUSES] },
          },
          orderBy: {
            installedAt: 'desc',
          },
          take: 1,
        },
        inspections: {
          select: {
            date: true,
          },
          orderBy: {
            date: 'desc',
          },
          take: 1,
        },
        featurePhoto: { select: { id: true, storageKey: true } },
      },
    });
    this.logger.log(`Hive with ID: ${id} updated successfully`);

    // Determine update type
    let updateType: 'status' | 'settings' | 'general' = 'general';
    if (updateHiveDto.status) {
      updateType = 'status';
    } else if (updateHiveDto.settings) {
      updateType = 'settings';
    }

    // Emit event for hive update
    this.eventEmitter.emit(
      'hive.updated',
      new HiveUpdatedEvent(
        id,
        updateHiveDto.apiaryId ?? currentApiaryId,
        filter.userId,
        updateType,
      ),
    );

    const featurePhotoFields = await this.mapFeaturePhotoUrl(
      updatedHive.featurePhoto,
    );

    return {
      id: updatedHive.id,
      name: updatedHive.name,
      updatedAt: updatedHive.updatedAt.toISOString(),
      apiaryId: updatedHive.apiaryId || undefined,
      status: updatedHive.status as HiveStatus,
      notes: updatedHive.notes || undefined,
      installationDate: updatedHive.installationDate?.toISOString(),
      positionRow: updatedHive.positionRow ?? undefined,
      positionCol: updatedHive.positionCol ?? undefined,
      settings: (updatedHive.settings as HiveSettings) || undefined,
      ...featurePhotoFields,
    };
  }

  /** Throws NotFound unless the user can write to the hive's apiary. */
  private async assertHiveWritable(
    id: string,
    filter: ApiaryScopeFilter,
  ): Promise<void> {
    const hive = await this.prisma.hive.findFirst({
      where: { id, apiary: apiaryWriteScope(filter) },
      select: { id: true },
    });

    if (!hive) {
      this.logger.warn(
        `Hive with ID: ${id} not found or doesn't belong to this apiary when attempting removal`,
      );
      throw new NotFoundException(
        `Hive with id ${id} not found or doesn't belong to this apiary`,
      );
    }
  }

  async remove(id: string, filter: ApiaryScopeFilter) {
    this.logger.log(`Removing hive with ID: ${id}`);
    await this.assertHiveWritable(id, filter);

    const deletedHive = await this.prisma.hive.update({
      data: hiveStatusData(HiveStatus.ARCHIVED),
      where: { id },
    });
    this.logger.log(`Hive with ID: ${id} removed successfully`);
    return deletedHive;
  }

  /**
   * Permanently deletes a hive. The database cascade removes its inspections,
   * boxes, measurements, media rows and harvest entries; the media files are
   * then removed from storage. Queens who lived elsewhere too, or have
   * daughters, stay without a hive; the others are deleted.
   */
  async removePermanently(id: string, filter: ApiaryScopeFilter) {
    this.logger.log(`Permanently deleting hive with ID: ${id}`);
    await this.assertHiveWritable(id, filter);

    const storageKeys = await this.collectHiveStorageKeys(id);
    await this.prisma.$transaction(async (tx) => {
      await this.queenMovements.releaseHive(tx, id);
      await tx.hive.delete({ where: { id } });
    });
    // Files go after the rows, so a failed delete never leaves rows without files.
    await this.fileUpload.deleteManyFromStorage(storageKeys, id);

    this.logger.log({
      message: 'Hive permanently deleted',
      hiveId: id,
      storageKeysRemoved: storageKeys.length,
    });
  }

  /** Storage keys of every file attached to the hive or its inspections. */
  private async collectHiveStorageKeys(hiveId: string): Promise<string[]> {
    const [photos, documents, quickCheckPhotos, audio] = await Promise.all([
      this.prisma.photo.findMany({
        where: { OR: [{ hiveId }, { inspection: { hiveId } }] },
        select: { storageKey: true },
      }),
      this.prisma.document.findMany({
        where: { hiveId },
        select: { storageKey: true },
      }),
      this.prisma.quickCheckPhoto.findMany({
        where: { quickCheck: { hiveId } },
        select: { storageKey: true },
      }),
      this.prisma.inspectionAudio.findMany({
        where: { inspection: { hiveId } },
        select: { storageKey: true },
      }),
    ]);

    const keys = [...photos, ...documents, ...quickCheckPhotos, ...audio]
      .map((file) => file.storageKey)
      .filter(Boolean);
    return [...new Set(keys)];
  }

  async updateBoxes(
    id: string,
    updateHiveBoxesDto: UpdateHiveBoxes,
    filter: ApiaryScopeFilter,
  ): Promise<UpdateHiveResponse> {
    this.logger.log(`Updating boxes for hive with ID: ${id}`);
    this.logger.debug(`Box data: ${JSON.stringify(updateHiveBoxesDto)}`);
    // The user must be able to write to the hive's apiary.
    const hive = await this.prisma.hive.findFirst({
      where: { id, apiary: apiaryWriteScope(filter) },
      include: {
        boxes: {
          orderBy: {
            position: 'asc',
          },
        },
      },
    });

    if (!hive) {
      this.logger.warn(`Hive with ID: ${id} not found when updating boxes`);
      throw new NotFoundException(`Hive with id ${id} not found`);
    }

    const hiveApiaryId = hive.apiaryId;
    if (!hiveApiaryId) {
      throw new NotFoundException(`Hive with id ${id} has no apiary`);
    }

    const oldBoxes = hive.boxes || [];
    const newBoxes = updateHiveBoxesDto.boxes || [];
    const diff = diffBoxLayouts(oldBoxes, newBoxes);

    this.logger.debug(`Found hive, proceeding with box updates`);
    const updatedHive = await this.prisma.$transaction(async (tx) => {
      await replaceHiveBoxes(tx, id, oldBoxes, newBoxes);

      // Record the change on the hive's timeline
      if (hasLayoutChanges(diff)) {
        const { boxesAdded, boxesRemoved, framesAdded, framesRemoved } = diff;
        await tx.action.create({
          data: {
            hiveId: id,
            type: 'BOX_CONFIGURATION',
            notes:
              `Box configuration updated: ${signedCount(boxesAdded, '+', 'boxes')}${signedCount(boxesRemoved, '-', 'boxes')} ${signedCount(framesAdded, '+', 'frames')}${signedCount(framesRemoved, '-', 'frames')}`.trim(),
            date: new Date(),
            boxConfigurationAction: { create: diff },
          },
        });
      }

      // Return the hive with the updated boxes
      return tx.hive.findUnique({
        where: { id },
        include: {
          apiary: true,
          queens: {
            orderBy: {
              installedAt: 'desc',
            },
          },
          boxes: {
            orderBy: {
              position: 'asc',
            },
          },
          inspections: {
            orderBy: {
              date: 'desc',
            },
            include: {
              observations: true,
              actions: true,
            },
          },
        },
      });
    });

    // Transform to DTO
    if (!updatedHive) {
      this.logger.error(
        `Hive with ID: ${id} not found after updating boxes - this should not happen`,
      );
      throw new NotFoundException(
        `Hive with id ${id} not found after updating boxes`,
      );
    }

    this.logger.log(`Successfully updated boxes for hive: ${id}`);

    // Emit event for box update
    this.eventEmitter.emit(
      'hive.updated',
      new HiveUpdatedEvent(id, hiveApiaryId, filter.userId, 'boxes'),
    );

    return {
      id: updatedHive.id,
      name: updatedHive.name,
      updatedAt: updatedHive.updatedAt.toISOString(),
      apiaryId: updatedHive.apiaryId || undefined,
      status: updatedHive.status as HiveStatus,
      notes: updatedHive.notes || undefined,
      installationDate:
        typeof updatedHive.installationDate === 'string'
          ? updatedHive.installationDate
          : updatedHive.installationDate?.toISOString(),
      settings: (updatedHive.settings as HiveSettings) || undefined,
    };
  }
}
