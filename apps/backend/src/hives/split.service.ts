import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Box, Prisma } from '@/prisma/client';
import {
  ActionType,
  CURRENT_QUEEN_STATUSES,
  SplitHive,
  SplitHiveResponse,
  QueenStatus,
  SPLIT_FOLLOW_UP_DAYS,
  SplitQueenSource,
  haveSameFrameSize,
  queenStatusOnInstall,
} from 'shared-schemas';
import { PrismaService } from '../prisma/prisma.service';
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import { apiaryWriteAccessWhere, apiaryWriteScope } from '../common';

/** Status (and its timestamp, if it changes) for a queen moved into a hive. */
export const installStatus = (status: QueenStatus, at: Date) => {
  const next = queenStatusOnInstall(status);
  return next === status ? { status } : { status: next, statusChangedAt: at };
};

// Exported so the actions service can shift the reminder when a split is
// re-dated from the timeline.
export const SPLIT_FOLLOWUP_TITLE = 'Check requeening after split';

/** Status of the queen record a split creates, for the sources that add one. */
const NEW_QUEEN_STATUS: Partial<Record<SplitQueenSource, QueenStatus>> = {
  QUEEN_CELL: 'VIRGIN',
  VIRGIN: 'VIRGIN',
  MATED: 'ACTIVE',
};

// How many frames came out of which of the mother's boxes. Editing a hive's
// boxes recreates them with new ids, so the position is kept as a fallback.
const framesByBoxSchema = z.array(
  z.object({
    boxId: z.string(),
    position: z.number(),
    count: z.number(),
  }),
);
type FramesByBox = z.infer<typeof framesByBoxSchema>;

type SplitActionInput = {
  hiveId: string;
  date: Date;
  splitId: string;
  role: 'SOURCE' | 'NEW';
  counterpartHiveId: string;
  framesMoved: number;
  framesByBox: FramesByBox;
  queenDisposition: SplitHive['queenDisposition'];
  queenSource?: SplitQueenSource;
  newQueenId: string | null;
  notes?: string;
  userId?: string;
};

/**
 * Colony split (Volksteilung / Ableger): move X frames from a source hive into
 * a NEW hive, in one transaction.
 */
@Injectable()
export class SplitService {
  constructor(private readonly prisma: PrismaService) {}

  private async createSplitAction(
    tx: Prisma.TransactionClient,
    p: SplitActionInput,
  ): Promise<void> {
    const action = await tx.action.create({
      data: {
        hiveId: p.hiveId,
        type: ActionType.SPLIT,
        date: p.date,
        notes: p.notes,
        ...(p.userId && { createdByUserId: p.userId }),
      },
    });
    await tx.splitAction.create({
      data: {
        actionId: action.id,
        splitId: p.splitId,
        role: p.role,
        counterpartHiveId: p.counterpartHiveId,
        framesMoved: p.framesMoved,
        framesByBox: p.framesByBox,
        queenDisposition: p.queenDisposition,
        queenSource: p.queenSource,
        newQueenId: p.newQueenId,
      },
    });
  }

  /**
   * Validates the frames to move: brood boxes of the source, within stock, all
   * of one frame size (they end up in one box). Returns the boxes they come
   * from, bottom first.
   */
  private resolveFrames(
    sourceBoxes: Box[],
    framesMoved: SplitHive['framesMoved'],
  ) {
    const boxById = new Map(sourceBoxes.map((b) => [b.id, b]));
    const countByBox = new Map<string, number>();
    for (const { boxId, count } of framesMoved) {
      countByBox.set(boxId, (countByBox.get(boxId) ?? 0) + count);
    }

    const taken = [...countByBox].map(([boxId, count]) => {
      const box = boxById.get(boxId);
      if (!box) {
        throw new BadRequestException(
          `Box ${boxId} does not belong to the source hive`,
        );
      }
      if (box.type !== 'BROOD') {
        throw new BadRequestException(
          'Frames can only be moved from brood boxes',
        );
      }
      if (count > box.frameCount) {
        throw new BadRequestException(
          `Cannot move ${count} frames from a box that has ${box.frameCount}`,
        );
      }
      return { box, count };
    });
    taken.sort((a, b) => a.box.position - b.box.position);

    if (taken.some(({ box }) => !haveSameFrameSize(taken[0].box, box))) {
      throw new BadRequestException(
        'Frames of different sizes cannot be moved in one split',
      );
    }
    return taken;
  }

  /** The new hive's apiary: any apiary the caller can write to. */
  private async resolveTargetApiary(
    tx: Prisma.TransactionClient,
    sourceApiaryId: string,
    requestedApiaryId: string | undefined,
    filter: ApiaryScopeFilter,
  ): Promise<string> {
    if (!requestedApiaryId || requestedApiaryId === sourceApiaryId) {
      return sourceApiaryId;
    }
    const target = await tx.apiary.findFirst({
      where: {
        id: requestedApiaryId,
        ...apiaryWriteAccessWhere(filter.userId),
      },
      select: { id: true },
    });
    if (!target) {
      throw new NotFoundException('Target apiary not found or access denied');
    }
    return requestedApiaryId;
  }

  /** Moves the mother's queen (the given one, or her current one). */
  private async moveQueen(
    tx: Prisma.TransactionClient,
    p: { sourceId: string; daughterId: string; queenId?: string; date: Date },
  ): Promise<void> {
    const queen = await tx.queen.findFirst({
      where: {
        hiveId: p.sourceId,
        ...(p.queenId
          ? { id: p.queenId }
          : { status: { in: [...CURRENT_QUEEN_STATUSES] } }),
      },
    });
    if (!queen) {
      throw new BadRequestException(
        'No active queen found in the source hive to move to the new hive',
      );
    }
    await tx.queenMovement.create({
      data: {
        queenId: queen.id,
        fromHiveId: p.sourceId,
        toHiveId: p.daughterId,
        movedAt: p.date,
        reason: 'Colony split',
      },
    });
    await tx.queen.update({
      where: { id: queen.id },
      data: {
        hiveId: p.daughterId,
        installedAt: p.date,
        ...installStatus(queen.status, p.date),
      },
    });
  }

  /**
   * Records the queen (or queen cell) added to the queenless side. Returns her
   * id, or null when the source adds none.
   */
  private async addNewQueen(
    tx: Prisma.TransactionClient,
    hiveId: string,
    dto: SplitHive,
    date: Date,
  ): Promise<string | null> {
    const { queenSource, newQueen } = dto;
    const status = queenSource && NEW_QUEEN_STATUS[queenSource];
    if (!status) return null;

    const cappedAt =
      queenSource === 'QUEEN_CELL' ? newQueen?.cellCappedAt : undefined;
    const queen = await tx.queen.create({
      data: {
        hiveId,
        status,
        statusChangedAt: date,
        installedAt: date,
        cellCappedAt: cappedAt ? new Date(cappedAt) : null,
        // A cell or virgin is this season's queen; a mated one may be older.
        year:
          queenSource === 'MATED'
            ? (newQueen?.year ?? null)
            : date.getUTCFullYear(),
        movements: {
          create: {
            toHiveId: hiveId,
            movedAt: date,
            reason: 'Initial installation',
          },
        },
      },
    });
    return queen.id;
  }

  async split(
    sourceHiveId: string,
    dto: SplitHive,
    filter: ApiaryScopeFilter,
  ): Promise<SplitHiveResponse> {
    const date = new Date(dto.date);
    const followUpDays =
      dto.followUpDays ?? SPLIT_FOLLOW_UP_DAYS[dto.queenSource ?? 'UNDECIDED'];

    return this.prisma.$transaction(async (tx) => {
      // 1. Load + verify the source hive (the caller must be able to write to
      // its apiary: owner, or an active OWNER/EDITOR member).
      const source = await tx.hive.findFirst({
        where: { id: sourceHiveId, apiary: apiaryWriteScope(filter) },
        include: { boxes: true },
      });
      if (!source) {
        throw new NotFoundException('Source hive not found or access denied');
      }
      if (!source.apiaryId) {
        throw new BadRequestException('Source hive has no apiary');
      }

      // 2. Validate what moves and where to.
      const taken = this.resolveFrames(source.boxes, dto.framesMoved);
      const totalFrames = taken.reduce((sum, { count }) => sum + count, 0);
      const template = taken[0].box;
      const apiaryId = await this.resolveTargetApiary(
        tx,
        source.apiaryId,
        dto.apiaryId,
        filter,
      );

      // 3. Create the daughter hive + one brood box holding the moved frames,
      // of the same kind as the box they came from.
      const daughter = await tx.hive.create({
        data: {
          name: dto.newHiveName,
          apiaryId,
          status: 'ACTIVE',
          // The daughter colony comes into existence at the split.
          installationDate: date,
          parentHiveId: source.id,
          ...(source.settings != null ? { settings: source.settings } : {}),
          boxes: {
            create: [
              {
                position: 0,
                frameCount: totalFrames,
                maxFrameCount: Math.max(template.maxFrameCount, totalFrames),
                hasExcluder: false,
                type: 'BROOD',
                variant: template.variant,
                frameSizeId: template.frameSizeId,
              },
            ],
          },
        },
      });

      // 4. Debit the source brood box(es).
      for (const { box, count } of taken) {
        await tx.box.update({
          where: { id: box.id },
          data: { frameCount: { decrement: count } },
        });
      }

      // 5. The old queen stays or moves; the other side may get a new one.
      const queenMoves = dto.queenDisposition === 'MOVED_TO_NEW';
      if (queenMoves) {
        await this.moveQueen(tx, {
          sourceId: source.id,
          daughterId: daughter.id,
          queenId: dto.queenId,
          date,
        });
      }
      const queenless = queenMoves
        ? { hiveId: source.id, apiaryId: source.apiaryId }
        : { hiveId: daughter.id, apiaryId };
      const newQueenId = await this.addNewQueen(
        tx,
        queenless.hiveId,
        dto,
        date,
      );

      // 6. Write the matched SPLIT action pair.
      const splitId = randomUUID();
      const shared = {
        date,
        splitId,
        framesMoved: totalFrames,
        framesByBox: taken.map(({ box, count }) => ({
          boxId: box.id,
          position: box.position,
          count,
        })),
        queenDisposition: dto.queenDisposition,
        queenSource: dto.queenSource,
        newQueenId,
        notes: dto.notes,
        userId: filter.userId,
      };
      await this.createSplitAction(tx, {
        ...shared,
        hiveId: source.id,
        role: 'SOURCE',
        counterpartHiveId: daughter.id,
      });
      await this.createSplitAction(tx, {
        ...shared,
        hiveId: daughter.id,
        role: 'NEW',
        counterpartHiveId: source.id,
      });

      // 7. Follow-up reminder for the queenless side, in that hive's apiary.
      if (followUpDays > 0) {
        await tx.todo.create({
          data: {
            title: SPLIT_FOLLOWUP_TITLE,
            description:
              'Verify the queenless colony from the split is raising or has accepted a queen.',
            dueDate: new Date(date.getTime() + followUpDays * 86_400_000),
            ...queenless,
          },
        });
      }

      return {
        splitId,
        sourceHiveId: source.id,
        newHiveId: daughter.id,
      };
    });
  }

  /**
   * Puts the moved frames back into the boxes they came from. Splits recorded
   * before `framesByBox` existed return everything to the lowest brood box, as
   * do frames whose box is gone.
   */
  private async restoreFrames(
    tx: Prisma.TransactionClient,
    hiveId: string,
    split: { framesMoved: number; framesByBox: Prisma.JsonValue },
  ): Promise<void> {
    const broodBoxes = await tx.box.findMany({
      where: { hiveId, type: 'BROOD' },
      orderBy: { position: 'asc' },
    });
    const parsed = framesByBoxSchema.safeParse(split.framesByBox);
    const moves = parsed.success
      ? parsed.data
      : [{ boxId: null, position: null, count: split.framesMoved }];

    for (const { boxId, position, count } of moves) {
      const target =
        broodBoxes.find((b) => b.id === boxId) ??
        broodBoxes.find((b) => b.position === position) ??
        broodBoxes[0];
      if (!target) return;
      await tx.box.update({
        where: { id: target.id },
        data: { frameCount: { increment: count } },
      });
    }
  }

  /**
   * Whether undoing would delete something recorded since the split: anything
   * on the daughter hive, or a new queen whose status has moved on.
   */
  private async hasLaterRecords(
    tx: Prisma.TransactionClient,
    newHiveId: string,
    split: { queenSource: string | null; newQueenId: string | null },
  ): Promise<boolean> {
    const actions = await tx.action.count({
      where: { hiveId: newHiveId, NOT: { type: ActionType.SPLIT } },
    });
    const inspections = await tx.inspection.count({
      where: { hiveId: newHiveId },
    });
    if (actions > 0 || inspections > 0) return true;
    if (!split.newQueenId) return false;

    const newQueen = await tx.queen.findUnique({
      where: { id: split.newQueenId },
      select: { status: true },
    });
    return (
      newQueen !== null &&
      newQueen.status !==
        NEW_QUEEN_STATUS[split.queenSource as SplitQueenSource]
    );
  }

  /**
   * Undo a split: restore the mother's frames, revert the queen move, remove the
   * queen the split added and the follow-up reminder, delete the SPLIT action
   * pair, and delete the daughter hive. Only allowed when nothing was recorded
   * since (see hasLaterRecords), unless `force` is set.
   */
  async undo(
    sourceHiveId: string,
    splitId: string,
    filter: ApiaryScopeFilter,
    force = false,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const actions = await tx.action.findMany({
        where: { type: ActionType.SPLIT, splitAction: { splitId } },
        include: { splitAction: true },
      });
      const sourceAction = actions.find(
        (a) => a.splitAction?.role === 'SOURCE',
      );
      const newAction = actions.find((a) => a.splitAction?.role === 'NEW');
      if (
        !sourceAction?.splitAction ||
        !newAction?.hiveId ||
        !sourceAction.hiveId
      ) {
        throw new NotFoundException('Split not found');
      }
      if (sourceAction.hiveId !== sourceHiveId) {
        throw new BadRequestException('Split does not belong to this hive');
      }

      // Access: the caller must be able to write to the source hive's apiary.
      const owned = await tx.hive.findFirst({
        where: { id: sourceHiveId, apiary: apiaryWriteScope(filter) },
      });
      if (!owned) {
        throw new NotFoundException('Split not found or access denied');
      }

      const newHiveId = newAction.hiveId;
      const { queenDisposition, newQueenId } = sourceAction.splitAction;

      // Guardrail: block if the daughter already has its own records.
      if (
        !force &&
        (await this.hasLaterRecords(tx, newHiveId, sourceAction.splitAction))
      ) {
        throw new ConflictException(
          'The new hive already has records; pass force=true to undo anyway.',
        );
      }

      // Remove the queen added at the split, unless she has since moved to a
      // hive that has nothing to do with it.
      if (newQueenId) {
        await tx.queen.deleteMany({
          where: { id: newQueenId, hiveId: { in: [sourceHiveId, newHiveId] } },
        });
      }

      // Revert a queen that was moved to the daughter.
      if (queenDisposition === 'MOVED_TO_NEW') {
        const queen = await tx.queen.findFirst({
          where: {
            hiveId: newHiveId,
            status: { in: [...CURRENT_QUEEN_STATUSES] },
          },
        });
        if (queen) {
          await tx.queenMovement.create({
            data: {
              queenId: queen.id,
              fromHiveId: newHiveId,
              toHiveId: sourceHiveId,
              movedAt: new Date(sourceAction.date),
              reason: 'Undo colony split',
            },
          });
          await tx.queen.update({
            where: { id: queen.id },
            data: {
              hiveId: sourceHiveId,
              ...installStatus(queen.status, new Date(sourceAction.date)),
            },
          });
        }
      }

      await this.restoreFrames(tx, sourceHiveId, sourceAction.splitAction);

      // Remove the follow-up reminder created for the queenless side.
      const queenlessHiveId =
        queenDisposition === 'MOVED_TO_NEW' ? sourceHiveId : newHiveId;
      await tx.todo.deleteMany({
        where: {
          hiveId: queenlessHiveId,
          title: SPLIT_FOLLOWUP_TITLE,
          completed: false,
        },
      });

      // Delete the SPLIT action pair, then the daughter hive (cascades its
      // boxes and its own — already removed — split action).
      await tx.splitAction.deleteMany({ where: { splitId } });
      await tx.action.deleteMany({
        where: { id: { in: [sourceAction.id, newAction.id] } },
      });
      await tx.hive.delete({ where: { id: newHiveId } });
    });
  }
}
