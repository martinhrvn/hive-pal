import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateLot,
  DEFAULT_LOT_NUMBER_PATTERN,
  LotHarvest,
  LotListItem,
  LotResponse,
  LotSettings,
  PublicLot,
  UpdateLot,
} from 'shared-schemas';
import { Prisma } from '@/prisma/client';
import { apiaryAccessWhere, apiaryWriteAccessWhere } from '../common';
import { PrismaService } from '../prisma/prisma.service';
import {
  LOT_HARVEST_SELECT,
  toLotData,
  PUBLIC_LOT_HARVEST_SELECT,
  toLotDetails,
  toLotFields,
  toLotHarvest,
  toPublicHarvest,
} from './lot-mapping';
import { LotNumbersService, yearIn } from './lot-numbers.service';

/** Own lots, and lots holding a harvest from an apiary matching `apiary`. */
const lotWhere = (
  userId: string,
  apiary: Prisma.ApiaryWhereInput,
): Prisma.LotWhereInput => ({
  OR: [{ userId }, { harvests: { some: { apiary } } }],
});

const isDuplicateNumber = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

@Injectable()
export class LotsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lotNumbers: LotNumbersService,
  ) {}

  async findAll(userId: string): Promise<LotListItem[]> {
    const lots = await this.prisma.lot.findMany({
      where: lotWhere(userId, apiaryAccessWhere(userId)),
      orderBy: { createdAt: 'desc' },
      include: {
        harvests: {
          where: { apiary: apiaryAccessWhere(userId) },
          select: { totalWeight: true, totalWeightUnit: true },
        },
      },
    });
    return lots.map((lot) => ({
      id: lot.id,
      isPublic: lot.isPublic,
      isOwner: lot.userId === userId,
      harvestCount: lot.harvests.length,
      ...toLotDetails(lot),
    }));
  }

  async findOne(id: string, userId: string): Promise<LotResponse> {
    const [lot, editable] = await Promise.all([
      this.prisma.lot.findFirst({
        where: { id, ...lotWhere(userId, apiaryAccessWhere(userId)) },
        include: {
          harvests: {
            where: { apiary: apiaryAccessWhere(userId) },
            select: LOT_HARVEST_SELECT,
            orderBy: { date: 'asc' },
          },
        },
      }),
      this.prisma.lot.count({
        where: { id, ...lotWhere(userId, apiaryWriteAccessWhere(userId)) },
      }),
    ]);
    if (!lot) throw this.notFound();

    return {
      id: lot.id,
      isPublic: lot.isPublic,
      isOwner: lot.userId === userId,
      harvestCount: lot.harvests.length,
      ...toLotDetails(lot),
      notes: lot.notes,
      publicToken: lot.publicToken,
      canEdit: editable > 0,
      harvests: lot.harvests.map(toLotHarvest),
    };
  }

  async create(userId: string, dto: CreateLot): Promise<LotResponse> {
    const { number } = dto;
    const id = await this.rejectDuplicates(() =>
      number
        ? this.prisma.lot
            .create({ data: { ...toLotData(dto), userId, number } })
            .then((lot) => lot.id)
        : this.prisma.$transaction((tx) =>
            this.lotNumbers.createWithNextNumber(
              tx,
              userId,
              yearIn(new Date(), dto.timeZone),
              toLotData(dto),
            ),
          ),
    );
    return this.findOne(id, userId);
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateLot,
  ): Promise<LotResponse> {
    await this.findWritable(id, userId);
    await this.rejectDuplicates(() =>
      this.prisma.lot.update({
        where: { id },
        data: { ...toLotData(dto), number: dto.number },
      }),
    );
    return this.findOne(id, userId);
  }

  async delete(id: string, userId: string): Promise<void> {
    const { count } = await this.prisma.lot.deleteMany({
      where: { id, userId },
    });
    if (count === 0) throw this.notFound();
  }

  /** The token is kept when switching off, so printed codes work again later. */
  async setPublic(
    id: string,
    userId: string,
    isPublic: boolean,
  ): Promise<LotResponse> {
    const { count } = await this.prisma.lot.updateMany({
      where: { id, userId },
      data: { isPublic },
    });
    if (count === 0) throw this.notFound();
    if (isPublic) {
      await this.prisma.lot.updateMany({
        where: { id, publicToken: null },
        data: { publicToken: randomBytes(16).toString('hex') },
      });
    }
    return this.findOne(id, userId);
  }

  /** Harvests the user may add: the lot owner's, and not in a lot yet. */
  async findAvailableHarvests(
    id: string,
    userId: string,
  ): Promise<LotHarvest[]> {
    const lot = await this.findWritable(id, userId);
    const harvests = await this.prisma.harvest.findMany({
      where: this.addableWhere(lot.userId, userId),
      select: LOT_HARVEST_SELECT,
      orderBy: { date: 'desc' },
    });
    return harvests.map(toLotHarvest);
  }

  async addHarvest(
    id: string,
    userId: string,
    harvestId: string,
  ): Promise<LotResponse> {
    const lot = await this.findWritable(id, userId);
    await this.prisma.$transaction(async (tx) => {
      const isFirst = (await tx.harvest.count({ where: { lotId: id } })) === 0;
      const { count } = await tx.harvest.updateMany({
        where: { id: harvestId, ...this.addableWhere(lot.userId, userId) },
        data: { lotId: id },
      });
      if (count === 0) {
        throw new ConflictException(
          'Harvest not found, or it already belongs to a lot',
        );
      }
      if (isFirst) {
        const { honeyType, bestBefore } = await tx.harvest.findUniqueOrThrow({
          where: { id: harvestId },
        });
        await tx.lot.update({
          where: { id },
          data: {
            honeyType: lot.honeyType ?? honeyType,
            bestBefore: lot.bestBefore ?? bestBefore,
          },
        });
      }
    });
    return this.findOne(id, userId);
  }

  async removeHarvest(
    id: string,
    userId: string,
    harvestId: string,
  ): Promise<void> {
    const { count } = await this.prisma.harvest.updateMany({
      where: {
        id: harvestId,
        lotId: id,
        apiary: apiaryWriteAccessWhere(userId),
      },
      data: { lotId: null },
    });
    if (count === 0) {
      throw new NotFoundException('Harvest not found or access denied');
    }
  }

  async getSettings(userId: string): Promise<LotSettings> {
    const settings = await this.prisma.lotSettings.findUnique({
      where: { userId },
    });
    return {
      numberPattern: settings?.numberPattern ?? DEFAULT_LOT_NUMBER_PATTERN,
      producerName: settings?.producerName ?? null,
    };
  }

  async updateSettings(userId: string, dto: LotSettings): Promise<LotSettings> {
    const data = {
      numberPattern: dto.numberPattern,
      producerName: dto.producerName ?? null,
    };
    await this.prisma.lotSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return data;
  }

  /** No login needed. Unknown and switched-off links look the same. */
  async findPublic(publicToken: string): Promise<PublicLot> {
    const lot = await this.prisma.lot.findFirst({
      where: { publicToken, isPublic: true },
      include: {
        user: { select: { lotSettings: { select: { producerName: true } } } },
        harvests: {
          select: PUBLIC_LOT_HARVEST_SELECT,
          orderBy: { date: 'asc' },
        },
      },
    });
    if (!lot) throw new NotFoundException('Lot not found');
    return {
      ...toLotFields(lot),
      producerName: lot.user.lotSettings?.producerName ?? null,
      harvests: lot.harvests.map(toPublicHarvest),
    };
  }

  private addableWhere(
    ownerId: string,
    userId: string,
  ): Prisma.HarvestWhereInput {
    return {
      lotId: null,
      apiary: { AND: [{ userId: ownerId }, apiaryWriteAccessWhere(userId)] },
    };
  }

  private async findWritable(id: string, userId: string) {
    const lot = await this.prisma.lot.findFirst({
      where: { id, ...lotWhere(userId, apiaryWriteAccessWhere(userId)) },
    });
    if (!lot) throw this.notFound();
    return lot;
  }

  private async rejectDuplicates<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isDuplicateNumber(error)) {
        throw new ConflictException('A lot with this number already exists');
      }
      throw error;
    }
  }

  private notFound() {
    return new NotFoundException('Lot not found or access denied');
  }
}
