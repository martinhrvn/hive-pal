import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import {
  ChangedHive,
  INITIAL_INSTALLATION,
  QueenMovementService,
} from './queen-movement.service';
import { PrometheusService } from '../health/prometheus/prometheus.service';
import { Prisma } from '@/prisma/client';
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import {
  apiaryReadScope,
  apiaryWriteAccessWhere,
  apiaryWriteScope,
} from '../common';
import { HiveUpdatedEvent } from '../events/hive.events';
import {
  CURRENT_QUEEN_STATUSES,
  CreateQueen,
  QueenResponse,
  UpdateQueen,
  UpdateQueenMovement,
  RecordQueenTransfer,
  QueenDetail,
  QueenStatus,
} from 'shared-schemas';

const queenInclude = {
  hive: { select: { name: true, apiaryId: true } },
  apiary: { select: { name: true } },
} satisfies Prisma.QueenInclude;

const queenRefSelect = {
  id: true,
  name: true,
  year: true,
  color: true,
  status: true,
} satisfies Prisma.QueenSelect;

type QueenWithHive = Prisma.QueenGetPayload<{ include: typeof queenInclude }>;

// Guard against runaway walks through corrupt lineage data
const MAX_LINEAGE_DEPTH = 100;

/** Date fields: absent leaves the value alone, null clears it. */
const toOptionalDate = (value: string | Date | null | undefined) => {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(value);
};

@Injectable()
export class QueensService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prometheus: PrometheusService,
    private readonly eventEmitter: EventEmitter2,
    private readonly movements: QueenMovementService,
  ) {}

  private mapQueenToResponse(queen: QueenWithHive): QueenResponse {
    return {
      id: queen.id,
      hiveId: queen.hiveId,
      name: queen.name,
      hiveName: queen.hive?.name ?? null,
      apiaryId: queen.apiaryId,
      apiaryName: queen.apiary?.name ?? null,
      marking: queen.marking,
      color: queen.color,
      clipped: queen.clipped,
      year: queen.year,
      source: queen.source,
      status: queen.status,
      installedAt: queen.installedAt?.toISOString() ?? null,
      replacedAt: queen.replacedAt?.toISOString() ?? null,
      statusChangedAt: queen.statusChangedAt.toISOString(),
      cellCappedAt: queen.cellCappedAt?.toISOString() ?? null,
      emergedAt: queen.emergedAt?.toISOString() ?? null,
      notes: queen.notes,
      breeder: queen.breeder,
      line: queen.line,
      motherQueenId: queen.motherQueenId,
      matingType: queen.matingType,
      matingStation: queen.matingStation,
      matedAt: queen.matedAt?.toISOString() ?? null,
      gentleness: queen.gentleness,
      hygiene: queen.hygiene,
      swarmResistance: queen.swarmResistance,
      honeyProduction: queen.honeyProduction,
    };
  }

  /** Breeding/mating/trait columns shared by create and update. */
  private profileData(dto: UpdateQueen) {
    return {
      notes: dto.notes,
      breeder: dto.breeder,
      line: dto.line,
      matingType: dto.matingType,
      matingStation: dto.matingStation,
      matedAt: toOptionalDate(dto.matedAt),
      cellCappedAt: toOptionalDate(dto.cellCappedAt),
      emergedAt: toOptionalDate(dto.emergedAt),
      gentleness: dto.gentleness,
      hygiene: dto.hygiene,
      swarmResistance: dto.swarmResistance,
      honeyProduction: dto.honeyProduction,
    };
  }

  /**
   * A mother must be a queen the user can see in any of their apiaries, must
   * not be the queen itself, and must not be one of its descendants.
   */
  private async assertValidMother(
    motherQueenId: string,
    queenId: string | null,
    filter: ApiaryScopeFilter,
  ) {
    if (motherQueenId === queenId) {
      throw new BadRequestException('A queen cannot be her own mother');
    }
    const mother = await this.prisma.queen.findFirst({
      where: {
        id: motherQueenId,
        ...this.queenScopeWhere({ userId: filter.userId }, 'read'),
      },
      select: { id: true },
    });
    if (!mother) {
      throw new BadRequestException(
        `Mother queen with ID ${motherQueenId} not found`,
      );
    }
    if (!queenId) return;

    // Walk up from the new mother; reaching this queen means a cycle.
    const [cycle] = await this.prisma.$queryRaw<{ found: number }[]>`
      WITH RECURSIVE ancestors AS (
        SELECT "id", "motherQueenId", 1 AS depth
        FROM "Queen" WHERE "id" = ${motherQueenId}
        UNION ALL
        SELECT q."id", q."motherQueenId", a.depth + 1
        FROM "Queen" q JOIN ancestors a ON q."id" = a."motherQueenId"
        WHERE a.depth < ${MAX_LINEAGE_DEPTH}
      )
      SELECT 1 AS found FROM ancestors WHERE "id" = ${queenId} LIMIT 1
    `;
    if (cycle) {
      throw new BadRequestException(
        'A queen cannot descend from one of her daughters',
      );
    }
  }

  /**
   * Scope for a queen: the apiary she belongs to. Reading also covers former
   * apiaries, whose hive histories she is part of; writing does not.
   */
  private queenScopeWhere(
    filter: ApiaryScopeFilter,
    mode: 'read' | 'write',
  ): Prisma.QueenWhereInput {
    if (mode === 'write') return { apiary: apiaryWriteScope(filter) };
    const apiary = apiaryReadScope(filter);
    return {
      OR: [
        { apiary },
        {
          movements: {
            some: { OR: [{ fromHive: { apiary } }, { toHive: { apiary } }] },
          },
        },
      ],
    };
  }

  /** The apiary of a queen created without a hive: the selected one. */
  private async resolveHomeApiary(filter: ApiaryScopeFilter): Promise<string> {
    const apiary =
      filter.apiaryId &&
      (await this.prisma.apiary.findFirst({
        where: {
          id: filter.apiaryId,
          ...apiaryWriteAccessWhere(filter.userId),
        },
        select: { id: true },
      }));
    if (!apiary) {
      throw new BadRequestException(
        'A queen without a hive needs a selected apiary you can edit',
      );
    }
    return apiary.id;
  }

  private async assertWritableQueen(id: string, filter: ApiaryScopeFilter) {
    const queen = await this.prisma.queen.findFirst({
      where: { id, ...this.queenScopeWhere(filter, 'write') },
    });
    if (!queen) throw new NotFoundException(`Queen with ID ${id} not found`);
    return queen;
  }

  private async assertWritableHive(hiveId: string, filter: ApiaryScopeFilter) {
    const hive = await this.prisma.hive.findFirst({
      where: { id: hiveId, apiary: apiaryWriteScope(filter) },
      select: { id: true, apiaryId: true },
    });
    if (!hive) {
      throw new NotFoundException(
        `Hive with ID ${hiveId} not found or you cannot edit its apiary`,
      );
    }
    return hive;
  }

  async create(
    createQueenDto: CreateQueen,
    filter: ApiaryScopeFilter,
  ): Promise<QueenResponse> {
    if (createQueenDto.motherQueenId) {
      await this.assertValidMother(createQueenDto.motherQueenId, null, filter);
    }
    const { hiveId } = createQueenDto;
    const apiaryId = hiveId
      ? (await this.assertWritableHive(hiveId, filter)).apiaryId
      : await this.resolveHomeApiary(filter);
    const installedAt = toOptionalDate(createQueenDto.installedAt) ?? null;

    const { queen, changedHives } = await this.prisma.$transaction(
      async (tx) => {
        const { id } = await tx.queen.create({
          data: {
            apiaryId,
            name: createQueenDto.name,
            marking: createQueenDto.marking,
            color: createQueenDto.color,
            clipped: createQueenDto.clipped,
            year: createQueenDto.year,
            source: createQueenDto.source,
            status: createQueenDto.status ?? 'ACTIVE',
            installedAt,
            replacedAt: toOptionalDate(createQueenDto.replacedAt),
            motherQueenId: createQueenDto.motherQueenId,
            ...this.profileData(createQueenDto),
          },
        });
        const changedHives = hiveId
          ? await this.movements.record(tx, {
              queenId: id,
              toHiveId: hiveId,
              movedAt: installedAt ?? new Date(),
              reason: INITIAL_INSTALLATION,
              status: 'keep',
            })
          : [];
        const queen = await tx.queen.findUniqueOrThrow({
          where: { id },
          include: queenInclude,
        });
        return { queen, changedHives };
      },
    );

    this.notifyHivesChanged(changedHives, filter.userId);
    this.prometheus.incrementQueensCreated();
    return this.mapQueenToResponse(queen);
  }

  async findAll(
    filter: ApiaryScopeFilter,
    params?: { status?: string; hiveId?: string },
  ): Promise<QueenResponse[]> {
    // Selected apiary as a filter, or every apiary the user can access.
    // Includes queens of these apiaries that are not in a hive.
    const queens = await this.prisma.queen.findMany({
      where: {
        apiary: apiaryReadScope(filter),
        ...(params?.hiveId && { hiveId: params.hiveId }),
        ...(params?.status && { status: params.status as QueenStatus }),
      },
      include: queenInclude,
    });
    return queens.map((queen) => this.mapQueenToResponse(queen));
  }

  async findOne(id: string, filter: ApiaryScopeFilter): Promise<QueenResponse> {
    const queen = await this.prisma.queen.findFirst({
      where: { id, ...this.queenScopeWhere(filter, 'read') },
      include: queenInclude,
    });
    if (!queen) throw new NotFoundException(`Queen with ID ${id} not found`);
    return this.mapQueenToResponse(queen);
  }

  async update(
    id: string,
    updateQueenDto: UpdateQueen,
    filter: ApiaryScopeFilter,
  ): Promise<QueenResponse> {
    const existingQueen = await this.assertWritableQueen(id, filter);

    const { hiveId } = updateQueenDto;
    const movesHive = hiveId !== undefined && hiveId !== existingQueen.hiveId;
    // Moving the queen requires write access to the target hive's apiary.
    if (movesHive && hiveId) await this.assertWritableHive(hiveId, filter);
    if (updateQueenDto.motherQueenId) {
      await this.assertValidMother(updateQueenDto.motherQueenId, id, filter);
    }

    const statusChanged =
      !!updateQueenDto.status && updateQueenDto.status !== existingQueen.status;
    const installedAt = toOptionalDate(updateQueenDto.installedAt);
    const redatesInstall =
      installedAt !== undefined &&
      installedAt?.getTime() !== existingQueen.installedAt?.getTime();

    const { updatedQueen, changedHives } = await this.prisma.$transaction(
      async (tx) => {
        await tx.queen.update({
          where: { id },
          data: {
            name: updateQueenDto.name,
            marking: updateQueenDto.marking,
            color: updateQueenDto.color,
            clipped: updateQueenDto.clipped,
            year: updateQueenDto.year,
            source: updateQueenDto.source,
            status: updateQueenDto.status ?? undefined,
            statusChangedAt: statusChanged ? new Date() : undefined,
            replacedAt: toOptionalDate(updateQueenDto.replacedAt),
            motherQueenId: updateQueenDto.motherQueenId,
            ...this.profileData(updateQueenDto),
          },
        });
        // Where she is and since when belong to her movement history
        let changedHives: ChangedHive[] = [];
        if (movesHive) {
          changedHives = await this.movements.record(tx, {
            queenId: id,
            toHiveId: hiveId,
            movedAt: (redatesInstall && installedAt) || new Date(),
            isLatest: true,
            status: 'keep',
          });
        } else if (redatesInstall) {
          await this.movements.setInstalledAt(tx, id, installedAt);
        }
        const updatedQueen = await tx.queen.findUniqueOrThrow({
          where: { id },
          include: queenInclude,
        });
        return { updatedQueen, changedHives };
      },
    );

    this.notifyHivesChanged(changedHives, filter.userId);
    if (statusChanged && !movesHive && updatedQueen.hiveId) {
      this.notifyHivesChanged(
        [{ id: updatedQueen.hiveId, apiaryId: updatedQueen.apiaryId }],
        filter.userId,
      );
    }
    return this.mapQueenToResponse(updatedQueen);
  }

  async remove(id: string, filter: ApiaryScopeFilter) {
    await this.assertWritableQueen(id, filter);
    return this.prisma.queen.delete({ where: { id } });
  }

  async recordTransfer(
    queenId: string,
    dto: RecordQueenTransfer,
    filter: ApiaryScopeFilter,
  ): Promise<QueenDetail> {
    // The user must be able to write to the queen's apiary and to the target's.
    // The selected apiary is not a constraint: transfers may cross apiaries.
    await this.assertWritableQueen(queenId, filter);
    if (dto.toHiveId) await this.assertWritableHive(dto.toHiveId, filter);

    return this.changeHistory(queenId, filter, (tx) =>
      this.movements.record(tx, {
        queenId,
        toHiveId: dto.toHiveId,
        movedAt: dto.movedAt ? new Date(dto.movedAt) : new Date(),
        currentHiveSince: dto.currentHiveSince
          ? new Date(dto.currentHiveSince)
          : undefined,
        reason: dto.reason,
        notes: dto.notes,
      }),
    );
  }

  async updateMovement(
    queenId: string,
    movementId: string,
    dto: UpdateQueenMovement,
    filter: ApiaryScopeFilter,
  ): Promise<QueenDetail> {
    await this.assertWritableQueen(queenId, filter);
    if (dto.toHiveId) await this.assertWritableHive(dto.toHiveId, filter);

    return this.changeHistory(queenId, filter, (tx) =>
      this.movements.edit(tx, queenId, movementId, {
        toHiveId: dto.toHiveId,
        movedAt: dto.movedAt ? new Date(dto.movedAt) : undefined,
        reason: dto.reason,
        notes: dto.notes,
      }),
    );
  }

  async removeMovement(
    queenId: string,
    movementId: string,
    filter: ApiaryScopeFilter,
  ): Promise<QueenDetail> {
    await this.assertWritableQueen(queenId, filter);
    return this.changeHistory(queenId, filter, (tx) =>
      this.movements.remove(tx, queenId, movementId),
    );
  }

  private async changeHistory(
    queenId: string,
    filter: ApiaryScopeFilter,
    change: (tx: Prisma.TransactionClient) => Promise<ChangedHive[]>,
  ): Promise<QueenDetail> {
    const changedHives = await this.prisma.$transaction(change);
    this.notifyHivesChanged(changedHives, filter.userId);
    return this.getQueenHistory(queenId, filter);
  }

  async getQueenHistory(
    queenId: string,
    filter: ApiaryScopeFilter,
  ): Promise<QueenDetail> {
    const queen = await this.prisma.queen.findFirst({
      where: { id: queenId, ...this.queenScopeWhere(filter, 'read') },
      include: {
        ...queenInclude,
        movements: {
          include: {
            fromHive: { select: { name: true } },
            toHive: { select: { name: true } },
          },
          orderBy: [{ movedAt: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (!queen)
      throw new NotFoundException(`Queen with ID ${queenId} not found`);

    // Lineage may span apiaries; only show relatives the user can see.
    const relativesScope = this.queenScopeWhere(
      { userId: filter.userId },
      'read',
    );
    const [motherQueen, daughters] = await Promise.all([
      queen.motherQueenId
        ? this.prisma.queen.findFirst({
            where: { id: queen.motherQueenId, ...relativesScope },
            select: queenRefSelect,
          })
        : null,
      this.prisma.queen.findMany({
        where: { motherQueenId: queen.id, ...relativesScope },
        select: queenRefSelect,
        orderBy: [{ year: 'desc' }, { name: 'asc' }],
      }),
    ]);

    return {
      ...this.mapQueenToResponse(queen),
      motherQueen,
      daughters,
      movements: queen.movements.map((m) => ({
        id: m.id,
        queenId: m.queenId,
        // The hive's present name; the recorded one once it is deleted
        fromHiveId: m.fromHiveId,
        fromHiveName: m.fromHive?.name ?? m.fromHiveName,
        toHiveId: m.toHiveId,
        toHiveName: m.toHive?.name ?? m.toHiveName,
        movedAt: m.movedAt.toISOString(),
        reason: m.reason,
        notes: m.notes,
        isLinked: m.splitId !== null || m.combineId !== null,
      })),
    };
  }

  async getHiveQueenHistory(
    hiveId: string,
    filter: ApiaryScopeFilter,
  ): Promise<QueenResponse[]> {
    const hive = await this.prisma.hive.findFirst({
      where: { id: hiveId, apiary: apiaryReadScope(filter) },
    });
    if (!hive) throw new NotFoundException(`Hive with ID ${hiveId} not found`);

    const queens = await this.prisma.queen.findMany({
      where: {
        OR: [
          { hiveId },
          {
            movements: {
              some: { OR: [{ toHiveId: hiveId }, { fromHiveId: hiveId }] },
            },
          },
        ],
      },
      include: {
        ...queenInclude,
        // Include only movements relevant to this hive for date derivation
        movements: {
          where: { OR: [{ toHiveId: hiveId }, { fromHiveId: hiveId }] },
          orderBy: { movedAt: 'desc' },
        },
      },
    });

    // Deduplicate (a queen currently in the hive AND with movements would appear twice)
    const seen = new Set<string>();
    const uniqueQueens = queens.filter((q) => {
      if (seen.has(q.id)) return false;
      seen.add(q.id);
      return true;
    });

    // Sort by most recent movement involving this hive (descending)
    uniqueQueens.sort((a, b) => {
      const aDate =
        a.movements[0]?.movedAt?.getTime() ?? a.installedAt?.getTime() ?? 0;
      const bDate =
        b.movements[0]?.movedAt?.getTime() ?? b.installedAt?.getTime() ?? 0;
      return bDate - aDate;
    });

    return uniqueQueens.map((queen) => {
      // Derive hive-specific dates: when the queen moved INTO this hive and when they left
      const installedMovement = queen.movements.find(
        (m) => m.toHiveId === hiveId,
      );
      const leftMovement = queen.movements.find((m) => m.fromHiveId === hiveId);
      return {
        ...this.mapQueenToResponse(queen),
        installedAt:
          installedMovement?.movedAt.toISOString() ??
          queen.installedAt?.toISOString() ??
          null,
        replacedAt:
          leftMovement?.movedAt.toISOString() ??
          queen.replacedAt?.toISOString() ??
          null,
      };
    });
  }

  async findCurrentQueen(hiveId: string) {
    return this.prisma.queen.findFirst({
      where: { hiveId, status: { in: [...CURRENT_QUEEN_STATUSES] } },
    });
  }

  /** Re-runs the hives' alert checks, e.g. the virgin queen reminder. */
  private notifyHivesChanged(hives: ChangedHive[], userId: string) {
    for (const { id, apiaryId } of hives) {
      this.eventEmitter.emit(
        'hive.updated',
        new HiveUpdatedEvent(id, apiaryId ?? '', userId, 'general'),
      );
    }
  }
}
