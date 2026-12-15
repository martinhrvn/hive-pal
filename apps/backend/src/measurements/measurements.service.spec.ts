import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MeasurementsService } from './measurements.service';
import { apiaryWriteAccessWhere } from '../common';
import { WEIGHT_METRIC } from 'shared-schemas';

describe('MeasurementsService', () => {
  const scope = { apiaryId: 'apiary-1', userId: 'user-1' };
  const boxId = '22222222-2222-4222-8222-222222222222';

  const makeService = () => {
    const prisma = {
      hive: { findFirst: vi.fn().mockResolvedValue({ id: 'hive-1' }) },
      box: { findMany: vi.fn().mockResolvedValue([]) },
      measurement: {
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const logger = { setContext: vi.fn(), log: vi.fn() };
    const service = new MeasurementsService(
      prisma as unknown as ConstructorParameters<typeof MeasurementsService>[0],
      logger as unknown as ConstructorParameters<typeof MeasurementsService>[1],
    );
    return { service, prisma, logger };
  };

  it('records standalone manual weights with the manual source and no inspection', async () => {
    const { service, prisma } = makeService();
    const recordedAt = '2026-10-14T08:30:00.000Z';
    prisma.box.findMany.mockResolvedValue([{ id: boxId }]);
    prisma.measurement.createMany.mockResolvedValue({ count: 2 });

    const result = await service.createManualWeights('hive-1', scope, {
      weights: [
        { value: 42.5, unit: 'kg', recordedAt },
        { value: 12, unit: 'kg', boxId, side: 'FRONT', recordedAt },
      ],
    });

    expect(result).toEqual({ inserted: 2 });
    expect(prisma.hive.findFirst).toHaveBeenCalledWith({
      where: { id: 'hive-1', apiary: apiaryWriteAccessWhere('user-1') },
      select: { id: true },
    });
    expect(prisma.box.findMany).toHaveBeenCalledWith({
      where: { id: { in: [boxId] }, hiveId: 'hive-1' },
      select: { id: true },
    });
    expect(prisma.measurement.createMany).toHaveBeenCalledWith({
      data: [
        {
          hiveId: 'hive-1',
          metric: WEIGHT_METRIC,
          value: 42.5,
          unit: 'kg',
          recordedAt: new Date(recordedAt),
          source: 'manual',
          boxId: null,
          side: null,
        },
        {
          hiveId: 'hive-1',
          metric: WEIGHT_METRIC,
          value: 12,
          unit: 'kg',
          recordedAt: new Date(recordedAt),
          source: 'manual',
          boxId,
          side: 'FRONT',
        },
      ],
    });
  });

  it('defaults recordedAt to now and supports a whole-hive reading', async () => {
    const { service, prisma } = makeService();
    const before = Date.now();

    await service.createManualWeights('hive-1', scope, {
      weights: [{ value: 30, unit: 'kg' }],
    });

    const data = prisma.measurement.createMany.mock.calls[0][0].data;
    expect(data[0]).toMatchObject({
      metric: WEIGHT_METRIC,
      value: 30,
      unit: 'kg',
      source: 'manual',
      boxId: null,
      side: null,
    });
    expect(data[0].recordedAt).toBeInstanceOf(Date);
    expect(data[0].recordedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('rejects a hive in an apiary the user cannot write to', async () => {
    const { service, prisma } = makeService();
    prisma.hive.findFirst.mockResolvedValue(null);

    await expect(
      service.createManualWeights('hive-1', scope, {
        weights: [{ value: 10, unit: 'kg' }],
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.measurement.createMany).not.toHaveBeenCalled();
  });

  it('rejects boxes that do not belong to the hive', async () => {
    const { service, prisma } = makeService();
    prisma.box.findMany.mockResolvedValue([]);

    await expect(
      service.createManualWeights('hive-1', scope, {
        weights: [{ value: 10, unit: 'kg', boxId }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.measurement.createMany).not.toHaveBeenCalled();
  });
});
