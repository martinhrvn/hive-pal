import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  DEFAULT_LOT_NUMBER_PATTERN,
  lotNumberPeriod,
  renderLotNumber,
} from 'shared-schemas';
import { Prisma } from '@/prisma/client';

type Tx = Prisma.TransactionClient;
type LotDetails = Omit<Prisma.LotUncheckedCreateInput, 'userId' | 'number'>;

/** The calendar year where the user is; dates are stored as instants. */
export const yearIn = (date: Date, timeZone = 'UTC'): number =>
  Number(
    new Intl.DateTimeFormat('en', { timeZone, year: 'numeric' }).format(date),
  );

/** Creates lots with numbers that are unique for their owner. */
@Injectable()
export class LotNumbersService {
  /** A new lot with the next free number from the owner's pattern. */
  async createWithNextNumber(
    tx: Tx,
    userId: string,
    year: number,
    details: LotDetails,
  ): Promise<string> {
    const settings = await tx.lotSettings.findUnique({ where: { userId } });
    const pattern = settings?.numberPattern ?? DEFAULT_LOT_NUMBER_PATTERN;
    const period = lotNumberPeriod(pattern, year);

    // Numbers typed by hand may already be taken; skip past them.
    for (;;) {
      const seq = await this.nextSeq(tx, userId, period);
      const number = renderLotNumber(pattern, { year, seq });
      const id = await this.createIfFree(tx, { ...details, userId, number });
      if (id) return id;
    }
  }

  /** The owner's lot with this number, created if there is none. */
  async findOrCreate(
    tx: Tx,
    userId: string,
    number: string,
    details: LotDetails,
  ): Promise<string> {
    const id = await this.createIfFree(tx, { ...details, userId, number });
    if (id) return id;
    const lot = await tx.lot.findUniqueOrThrow({
      where: { userId_number: { userId, number } },
      select: { id: true },
    });
    return lot.id;
  }

  /**
   * Skips duplicates instead of failing, which would abort the transaction.
   * Returns null when the owner already has a lot with this number.
   */
  private async createIfFree(
    tx: Tx,
    data: Prisma.LotUncheckedCreateInput,
  ): Promise<string | null> {
    const id = randomUUID();
    const { count } = await tx.lot.createMany({
      data: { ...data, id },
      skipDuplicates: true,
    });
    return count > 0 ? id : null;
  }

  /** Atomic: the row stays locked until the transaction ends. */
  private async nextSeq(
    tx: Tx,
    userId: string,
    period: string,
  ): Promise<number> {
    const [{ lastSeq }] = await tx.$queryRaw<[{ lastSeq: number }]>`
      INSERT INTO "LotCounter" ("userId", "period", "lastSeq")
      VALUES (${userId}, ${period}, 1)
      ON CONFLICT ("userId", "period")
      DO UPDATE SET "lastSeq" = "LotCounter"."lastSeq" + 1
      RETURNING "lastSeq"`;
    return lastSeq;
  }
}
