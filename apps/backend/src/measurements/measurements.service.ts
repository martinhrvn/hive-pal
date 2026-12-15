import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CustomLoggerService } from '../logger/logger.service';
import { ApiaryScopeFilter } from '../interface/request-with.apiary';
import { apiaryReadScope, apiaryWriteScope } from '../common';
import {
  CreateManualWeights,
  CreateMeasurementBatch,
  CreateMeasurementBatchResponse,
  LatestMeasurementsResponse,
  MeasurementFilter,
  MeasurementResponse,
  MeasurementSide,
  WEIGHT_METRIC,
} from 'shared-schemas';

interface LatestRow {
  metric: string;
  value: number;
  unit: string | null;
  recordedAt: Date;
  source: string | null;
  boxId: string | null;
  side: MeasurementSide | null;
}

@Injectable()
export class MeasurementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
  ) {
    this.logger.setContext('MeasurementsService');
  }

  async createBatch(
    hiveId: string,
    apiaryId: string,
    dto: CreateMeasurementBatch,
  ): Promise<CreateMeasurementBatchResponse> {
    await this.assertHiveInApiary(hiveId, apiaryId);

    const now = new Date();
    const rows = dto.measurements.map((m) => ({
      hiveId,
      metric: m.metric,
      value: m.value,
      unit: m.unit ?? null,
      recordedAt: m.recordedAt ? new Date(m.recordedAt) : now,
      source: m.source ?? null,
      boxId: m.boxId ?? null,
      side: m.side ?? null,
    }));

    const result = await this.prisma.measurement.createMany({ data: rows });

    this.logger.log({
      message: 'Measurements ingested',
      hiveId,
      apiaryId,
      count: result.count,
    });

    return { inserted: result.count };
  }

  /**
   * Records manual hive weights without an inspection. Authorizes against the
   * hive's own apiary (write scope) so it also works in cross-apiary view-all
   * mode, and validates that referenced boxes belong to the hive.
   */
  async createManualWeights(
    hiveId: string,
    scope: ApiaryScopeFilter,
    dto: CreateManualWeights,
  ): Promise<CreateMeasurementBatchResponse> {
    const hive = await this.prisma.hive.findFirst({
      where: { id: hiveId, apiary: apiaryWriteScope(scope) },
      select: { id: true },
    });
    if (!hive) {
      throw new NotFoundException(`Hive with ID ${hiveId} not found`);
    }

    const boxIds = [
      ...new Set(
        dto.weights
          .map((w) => w.boxId)
          .filter((b): b is string => typeof b === 'string'),
      ),
    ];
    if (boxIds.length > 0) {
      const boxes = await this.prisma.box.findMany({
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

    const now = new Date();
    const result = await this.prisma.measurement.createMany({
      data: dto.weights.map((w) => ({
        hiveId,
        metric: WEIGHT_METRIC,
        value: w.value,
        unit: w.unit ?? 'kg',
        recordedAt: w.recordedAt ? new Date(w.recordedAt) : now,
        source: 'manual',
        boxId: w.boxId ?? null,
        side: w.side ?? null,
      })),
    });

    this.logger.log({
      message: 'Manual weights recorded',
      hiveId,
      userId: scope.userId,
      count: result.count,
    });

    return { inserted: result.count };
  }

  async findForHive(
    hiveId: string,
    scope: ApiaryScopeFilter,
    filter: MeasurementFilter,
  ): Promise<MeasurementResponse[]> {
    await this.assertHiveAccess(hiveId, scope);

    const where: {
      hiveId: string;
      metric?: string;
      recordedAt?: { gte?: Date; lte?: Date };
    } = { hiveId };

    if (filter.metric) where.metric = filter.metric;
    if (filter.from || filter.to) {
      where.recordedAt = {};
      if (filter.from) where.recordedAt.gte = new Date(filter.from);
      if (filter.to) where.recordedAt.lte = new Date(filter.to);
    }

    const rows = await this.prisma.measurement.findMany({
      where,
      orderBy: { recordedAt: 'desc' },
      take: filter.limit ?? 1000,
    });

    return rows.map((r) => ({
      id: r.id,
      hiveId: r.hiveId,
      metric: r.metric,
      value: r.value,
      unit: r.unit,
      recordedAt: r.recordedAt.toISOString(),
      source: r.source,
      createdAt: r.createdAt.toISOString(),
      boxId: r.boxId,
      side: r.side,
      inspectionId: r.inspectionId,
    }));
  }

  async findLatestForHive(
    hiveId: string,
    scope: ApiaryScopeFilter,
  ): Promise<LatestMeasurementsResponse> {
    await this.assertHiveAccess(hiveId, scope);

    const rows = await this.prisma.$queryRaw<LatestRow[]>`
      SELECT DISTINCT ON (metric)
        metric, value, unit, "recordedAt", source, "boxId", side
      FROM "Measurement"
      WHERE "hiveId" = ${hiveId}
      ORDER BY metric, "recordedAt" DESC
    `;

    const result: LatestMeasurementsResponse = {};
    for (const row of rows) {
      result[row.metric] = {
        value: row.value,
        unit: row.unit,
        recordedAt: row.recordedAt.toISOString(),
        source: row.source,
        boxId: row.boxId,
        side: row.side,
      };
    }
    return result;
  }

  // Read access for @ApiaryOptional() handlers: the hive must be in an apiary
  // the user can access (narrowed to the selected apiary when one is set).
  private async assertHiveAccess(
    hiveId: string,
    scope: ApiaryScopeFilter,
  ): Promise<void> {
    const hive = await this.prisma.hive.findFirst({
      where: { id: hiveId, apiary: apiaryReadScope(scope) },
      select: { id: true },
    });

    if (!hive) {
      throw new NotFoundException(`Hive with ID ${hiveId} not found`);
    }
  }

  private async assertHiveInApiary(
    hiveId: string,
    apiaryId: string,
  ): Promise<void> {
    const hive = await this.prisma.hive.findFirst({
      where: { id: hiveId, apiaryId },
      select: { id: true },
    });

    if (!hive) {
      throw new NotFoundException(`Hive with ID ${hiveId} not found in apiary`);
    }
  }
}
