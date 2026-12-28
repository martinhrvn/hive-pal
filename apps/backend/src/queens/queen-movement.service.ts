import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, QueenMovement } from '@/prisma/client';
import {
  CURRENT_QUEEN_STATUSES,
  QueenStatus,
  isCurrentQueenStatus,
  queenStatusOnInstall,
} from 'shared-schemas';
import {
  Move,
  NO_HIVE,
  Place,
  addsMoveToSamePlace,
  deleteMove,
  extractMove,
  insertMove,
  isLinked,
  sortMoves,
} from './movement-chain';

type Tx = Prisma.TransactionClient;

/** A hive whose current queen changed; its alerts need another look. */
export type ChangedHive = { id: string; apiaryId: string | null };

/** The split or combine that makes a move. */
type MoveCause = { splitId: string } | { combineId: string };

export const INITIAL_INSTALLATION = 'Initial installation';

type RecordMove = {
  queenId: string;
  toHiveId: string | null;
  movedAt: Date;
  reason?: string | null;
  notes?: string | null;
  cause?: MoveCause;
  /**
   * The move is happening now, whatever its date says: dated after her latest
   * one if need be, so that she always ends up in `toHiveId`.
   */
  isLatest?: boolean;
  /**
   * Moving in normally makes her the hive's laying queen (`install`). `keep`
   * leaves her status alone, e.g. when recording a queen of the past.
   */
  status?: 'install' | 'keep';
  /** When she came to her current hive, used if that was never recorded. */
  currentHiveSince?: Date;
};

type History = {
  queen: {
    id: string;
    hiveId: string | null;
    status: QueenStatus;
    installedAt: Date | null;
  };
  moves: Move[];
};

/** Whose hive it becomes when she lands in one that has a current queen. */
type OnOccupied = 'replace' | 'reject';

const toMove = (row: QueenMovement): Move => ({
  id: row.id,
  from: {
    hiveId: row.fromHiveId,
    hiveName: row.fromHiveName,
    apiaryId: row.fromApiaryId,
    apiaryName: row.fromApiaryName,
  },
  to: {
    hiveId: row.toHiveId,
    hiveName: row.toHiveName,
    apiaryId: row.toApiaryId,
    apiaryName: row.toApiaryName,
  },
  movedAt: row.movedAt,
  createdAt: row.createdAt,
  splitId: row.splitId,
  combineId: row.combineId,
});

const fromColumns = (place: Place) => ({
  fromHiveId: place.hiveId,
  fromHiveName: place.hiveName,
  fromApiaryId: place.apiaryId,
  fromApiaryName: place.apiaryName,
});

const toColumns = (place: Place) => ({
  toHiveId: place.hiveId,
  toHiveName: place.hiveName,
  toApiaryId: place.apiaryId,
  toApiaryName: place.apiaryName,
});

const justAfter = (date: Date) => new Date(date.getTime() + 1);
const justBefore = (date: Date) => new Date(date.getTime() - 1);

/**
 * The only place that moves queens between hives. A queen's hive, apiary and
 * installation date follow from her latest movement, so every change goes
 * through her history here. Callers check access and pass their transaction.
 */
@Injectable()
export class QueenMovementService {
  /** Records a move. One dated before her latest move is history only. */
  async record(tx: Tx, input: RecordMove): Promise<ChangedHive[]> {
    const history = await this.load(tx, input.queenId, input.currentHiveSince);
    const { queen, moves } = history;
    const last = moves.at(-1);
    const isTooEarly =
      input.isLatest &&
      last &&
      input.movedAt.getTime() <= last.movedAt.getTime();

    const move: Move = {
      id: randomUUID(),
      // Without recorded moves, her current hive is all that is known
      from: last ? NO_HIVE : await this.placeOf(tx, queen.hiveId),
      to: await this.placeOf(tx, input.toHiveId),
      movedAt: isTooEarly ? justAfter(last.movedAt) : input.movedAt,
      createdAt: new Date(),
      splitId: null,
      combineId: null,
      ...input.cause,
    };
    const after = insertMove(moves, move);
    this.assertRealMoves(moves, after);

    const { from } = after.find(({ id }) => id === move.id) ?? move;
    await tx.queenMovement.create({
      data: {
        id: move.id,
        queenId: queen.id,
        ...fromColumns(from),
        ...toColumns(move.to),
        movedAt: move.movedAt,
        createdAt: move.createdAt,
        splitId: move.splitId,
        combineId: move.combineId,
        reason: input.reason,
        notes: input.notes,
      },
    });
    await this.saveLinks(tx, moves, after);
    return this.settle(tx, history, after, {
      install: input.status !== 'keep',
      onOccupied: 'replace',
    });
  }

  /** Corrects a recorded move. */
  async edit(
    tx: Tx,
    queenId: string,
    movementId: string,
    changes: {
      toHiveId?: string | null;
      movedAt?: Date;
      reason?: string | null;
      notes?: string | null;
    },
  ): Promise<ChangedHive[]> {
    const history = await this.load(tx, queenId);
    const { moves } = history;
    const move = this.find(moves, movementId);
    const { toHiveId, movedAt, reason, notes } = changes;
    const changesHive = toHiveId !== undefined && toHiveId !== move.to.hiveId;
    const changesDate =
      movedAt !== undefined && movedAt.getTime() !== move.movedAt.getTime();

    if (changesHive || changesDate) this.assertNotLinked(move);
    await tx.queenMovement.update({
      where: { id: movementId },
      data: { reason, notes },
    });
    if (!changesHive && !changesDate) return [];

    const edited: Move = {
      ...move,
      from: moves[0].id === movementId ? move.from : NO_HIVE,
      to: changesHive ? await this.placeOf(tx, toHiveId) : move.to,
      movedAt: movedAt ?? move.movedAt,
    };
    const after = insertMove(extractMove(moves, movementId), edited);
    this.assertRealMoves(moves, after);

    await tx.queenMovement.update({
      where: { id: movementId },
      data: { ...toColumns(edited.to), movedAt: edited.movedAt },
    });
    await this.saveLinks(tx, moves, after);
    return this.settle(tx, history, after, {
      // Choosing another hive for her latest move is as good as moving her
      // there. If only the order changed, nobody asked to replace a queen.
      onOccupied:
        changesHive && after.at(-1)?.id === movementId ? 'replace' : 'reject',
    });
  }

  /** Deletes a recorded move, as if it never happened. */
  async remove(
    tx: Tx,
    queenId: string,
    movementId: string,
  ): Promise<ChangedHive[]> {
    const history = await this.load(tx, queenId);
    const move = this.find(history.moves, movementId);
    this.assertNotLinked(move);
    if (history.moves.length === 1) {
      throw new BadRequestException(
        'This is her only recorded move; edit it instead of deleting it',
      );
    }
    return this.dropMove(tx, history, move, 'reject');
  }

  /** Takes back the moves a split made, except those of the queen it added. */
  async undoSplit(
    tx: Tx,
    splitId: string,
    newQueenId: string | null,
    onOccupied: OnOccupied,
  ): Promise<void> {
    const rows = await tx.queenMovement.findMany({
      where: { splitId, ...(newQueenId && { queenId: { not: newQueenId } }) },
      select: { id: true, queenId: true },
    });
    for (const { id, queenId } of rows) {
      const history = await this.load(tx, queenId);
      await this.dropMove(
        tx,
        history,
        this.find(history.moves, id),
        onOccupied,
      );
    }
  }

  /**
   * Dates the moves of a split or combine along with it, without passing the
   * moves before and after.
   */
  async redate(tx: Tx, cause: MoveCause, date: Date): Promise<void> {
    const rows = await tx.queenMovement.findMany({
      where: cause,
      select: { id: true, queenId: true },
    });
    for (const { id, queenId } of rows) {
      const { moves } = await this.load(tx, queenId);
      const index = moves.findIndex((move) => move.id === id);
      await this.redateWithinOrder(tx, queenId, moves, index, date);
    }
  }

  /** The split or combine is gone from the timeline: its moves stand alone. */
  async unlink(tx: Tx, cause: MoveCause): Promise<void> {
    await tx.queenMovement.updateMany({
      where: cause,
      data: { splitId: null, combineId: null },
    });
  }

  /** Corrects when she came to her current hive. */
  async setInstalledAt(
    tx: Tx,
    queenId: string,
    installedAt: Date | null,
  ): Promise<void> {
    await tx.queen.update({ where: { id: queenId }, data: { installedAt } });
    if (!installedAt) return;

    // Also records the first move, if there was none
    const { queen, moves } = await this.load(tx, queenId);
    const last = moves.at(-1);
    if (
      !queen.hiveId ||
      !last ||
      last.movedAt.getTime() === installedAt.getTime()
    ) {
      return;
    }
    // Also for a split's queen: she may have been added some days later
    const previous = moves.at(-2);
    if (previous && installedAt <= previous.movedAt) {
      throw new BadRequestException(
        'The installation date must be after her previous move',
      );
    }
    await tx.queenMovement.update({
      where: { id: last.id },
      data: { movedAt: installedAt },
    });
  }

  /**
   * Prepares a hive for permanent deletion. Queens with a story beyond it (a
   * daughter, or another hive) stay, without a hive; the others are deleted.
   */
  async releaseHive(tx: Tx, hiveId: string): Promise<void> {
    const queens = await tx.queen.findMany({
      where: { hiveId },
      select: {
        id: true,
        daughters: { select: { id: true, hiveId: true } },
        movements: {
          where: {
            OR: [
              { fromHiveId: { not: hiveId } },
              { toHiveId: { not: hiveId } },
            ],
          },
          select: { id: true },
          take: 1,
        },
      },
    });

    const kept = new Set(
      queens
        .filter(
          (queen) =>
            queen.movements.length > 0 ||
            queen.daughters.some((daughter) => daughter.hiveId !== hiveId),
        )
        .map((queen) => queen.id),
    );
    // A kept queen in this hive keeps her mother, and so on up the line
    let size: number;
    do {
      size = kept.size;
      for (const queen of queens) {
        if (queen.daughters.some((daughter) => kept.has(daughter.id))) {
          kept.add(queen.id);
        }
      }
    } while (kept.size > size);

    await tx.queen.deleteMany({
      where: { hiveId, id: { notIn: [...kept] } },
    });
    for (const queenId of kept) {
      await this.record(tx, {
        queenId,
        toHiveId: null,
        movedAt: new Date(),
        isLatest: true,
        reason: 'Hive deleted',
      });
    }

    // The hive may have been renamed since; keep the name it ended with
    const place = await this.placeOf(tx, hiveId);
    await tx.queenMovement.updateMany({
      where: { fromHiveId: hiveId },
      data: { fromHiveName: place.hiveName },
    });
    await tx.queenMovement.updateMany({
      where: { toHiveId: hiveId },
      data: { toHiveName: place.hiveName },
    });
  }

  /**
   * Loads her history, locked against other moves, and completes it when it
   * does not lead to the hive she is in: her first move is known from her
   * installation date, and a missing later one follows the last known move.
   */
  async load(
    tx: Tx,
    queenId: string,
    currentHiveSince?: Date,
  ): Promise<History> {
    await tx.$queryRaw`SELECT 1 FROM "Queen" WHERE "id" = ${queenId} FOR UPDATE`;
    const { movements, ...queen } = await tx.queen.findUniqueOrThrow({
      where: { id: queenId },
      select: {
        id: true,
        hiveId: true,
        status: true,
        installedAt: true,
        movements: true,
      },
    });
    const moves = sortMoves(movements.map(toMove));
    const last = moves.at(-1);

    const missing = this.missingMove(queen, last, currentHiveSince);
    if (missing) {
      const row = await tx.queenMovement.create({
        data: {
          queenId,
          ...fromColumns(last?.to ?? NO_HIVE),
          ...toColumns(await this.placeOf(tx, queen.hiveId)),
          ...missing,
        },
      });
      moves.push(toMove(row));
    }
    return { queen, moves };
  }

  private missingMove(
    queen: History['queen'],
    last: Move | undefined,
    currentHiveSince: Date | undefined,
  ): { movedAt: Date; reason: string } | null {
    if (last) {
      if (last.to.hiveId === queen.hiveId) return null;
      const next = justAfter(last.movedAt);
      return {
        movedAt:
          queen.installedAt && queen.installedAt > next
            ? queen.installedAt
            : next,
        reason: 'Current hive (move was not recorded)',
      };
    }
    const since = queen.installedAt ?? currentHiveSince;
    return queen.hiveId && since
      ? { movedAt: since, reason: INITIAL_INSTALLATION }
      : null;
  }

  private async placeOf(tx: Tx, hiveId: string | null): Promise<Place> {
    if (!hiveId) return NO_HIVE;
    const hive = await tx.hive.findUniqueOrThrow({
      where: { id: hiveId },
      select: {
        name: true,
        apiaryId: true,
        apiary: { select: { name: true } },
      },
    });
    return {
      hiveId,
      hiveName: hive.name,
      apiaryId: hive.apiaryId,
      apiaryName: hive.apiary?.name ?? null,
    };
  }

  private find(moves: Move[], movementId: string): Move {
    const move = moves.find(({ id }) => id === movementId);
    if (!move) {
      throw new NotFoundException(`Movement with ID ${movementId} not found`);
    }
    return move;
  }

  private assertNotLinked(move: Move) {
    if (isLinked(move)) {
      throw new BadRequestException(
        'This move belongs to a split or combine; change it there',
      );
    }
  }

  private assertRealMoves(before: Move[], after: Move[]) {
    if (addsMoveToSamePlace(before, after)) {
      throw new BadRequestException(
        'The queen would move to the hive she is already in',
      );
    }
  }

  private async dropMove(
    tx: Tx,
    history: History,
    move: Move,
    onOccupied: OnOccupied,
  ): Promise<ChangedHive[]> {
    const after = deleteMove(history.moves, move.id);
    const kept = new Set(after.map(({ id }) => id));
    await tx.queenMovement.deleteMany({
      where: {
        id: {
          in: history.moves.map(({ id }) => id).filter((id) => !kept.has(id)),
        },
      },
    });
    await this.saveLinks(tx, history.moves, after);
    return this.settle(tx, history, after, {
      onOccupied,
      fallback: move.from,
    });
  }

  private async redateWithinOrder(
    tx: Tx,
    queenId: string,
    moves: Move[],
    index: number,
    date: Date,
  ) {
    const previous = index > 0 ? moves[index - 1] : undefined;
    const next = moves.at(index + 1);
    let movedAt = date;
    if (next && movedAt >= next.movedAt) movedAt = justBefore(next.movedAt);
    if (previous && movedAt <= previous.movedAt) {
      movedAt = justAfter(previous.movedAt);
    }
    await tx.queenMovement.update({
      where: { id: moves[index].id },
      data: { movedAt },
    });
    if (!next && moves[index].to.hiveId) {
      await tx.queen.update({
        where: { id: queenId },
        data: { installedAt: movedAt },
      });
    }
  }

  /** Stores the `from` of every move that now follows a different one. */
  private async saveLinks(tx: Tx, before: Move[], after: Move[]) {
    const known = new Map(before.map((move) => [move.id, move.from]));
    for (const move of after) {
      if (known.has(move.id) && known.get(move.id) !== move.from) {
        await tx.queenMovement.update({
          where: { id: move.id },
          data: fromColumns(move.from),
        });
      }
    }
  }

  /** Brings the queen herself in line with her latest move. */
  private async settle(
    tx: Tx,
    { queen, moves: before }: History,
    after: Move[],
    options: { install?: boolean; onOccupied: OnOccupied; fallback?: Place },
  ): Promise<ChangedHive[]> {
    const last = after.at(-1);
    const hiveId = (last?.to ?? options.fallback ?? NO_HIVE).hiveId;
    const wasLast = before.at(-1);
    if (
      hiveId === queen.hiveId &&
      last?.id === wasLast?.id &&
      last?.movedAt.getTime() === wasLast?.movedAt.getTime()
    ) {
      return [];
    }

    const installedAt = hiveId ? { installedAt: last?.movedAt ?? null } : {};
    if (hiveId === queen.hiveId) {
      await tx.queen.update({ where: { id: queen.id }, data: installedAt });
      return [];
    }

    const changed: ChangedHive[] = [];
    if (queen.hiveId) {
      const { apiaryId } = await this.placeOf(tx, queen.hiveId);
      changed.push({ id: queen.hiveId, apiaryId });
    }
    if (!hiveId) {
      // She keeps her status and apiary until she gets a new hive
      await tx.queen.update({
        where: { id: queen.id },
        data: { hiveId: null },
      });
      return changed;
    }

    const { apiaryId } = await this.placeOf(tx, hiveId);
    changed.push({ id: hiveId, apiaryId });
    const since = last?.movedAt ?? new Date();
    const status = options.install
      ? queenStatusOnInstall(queen.status)
      : queen.status;
    if (isCurrentQueenStatus(status)) {
      await this.makeRoom(tx, hiveId, queen.id, since, options.onOccupied);
    }
    await tx.queen.update({
      where: { id: queen.id },
      data: {
        hiveId,
        apiaryId,
        ...installedAt,
        ...(status !== queen.status && { status, statusChangedAt: since }),
      },
    });
    return changed;
  }

  /** A hive has one current queen: the one there makes way. */
  private async makeRoom(
    tx: Tx,
    hiveId: string,
    queenId: string,
    at: Date,
    onOccupied: OnOccupied,
  ) {
    // Queens moving in at the same time take turns, so each sees the last one
    await tx.$queryRaw`SELECT 1 FROM "Hive" WHERE "id" = ${hiveId} FOR NO KEY UPDATE`;
    const others = {
      hiveId,
      id: { not: queenId },
      status: { in: [...CURRENT_QUEEN_STATUSES] },
    };
    if (onOccupied === 'reject' && (await tx.queen.count({ where: others }))) {
      throw new ConflictException(
        'This would put her back in a hive that has another queen now',
      );
    }
    await tx.queen.updateMany({
      where: others,
      data: { status: 'REPLACED', replacedAt: at, statusChangedAt: at },
    });
  }
}
