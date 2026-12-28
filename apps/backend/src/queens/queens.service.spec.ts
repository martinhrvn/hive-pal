import { BadRequestException, NotFoundException } from '@nestjs/common';
import { QueensService } from './queens.service';
import { createServiceTestModule } from '../test/service-test.helper';
import { apiaryWriteAccessWhere } from '../common';

describe('QueensService', () => {
  let service: QueensService;

  beforeEach(async () => {
    const { service: svc } = await createServiceTestModule(QueensService);
    service = svc;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('recordTransfer', () => {
    const filter = { apiaryId: 'apiary-a', userId: 'user-1' };
    const makeService = () => {
      const prisma = {
        $transaction: vi.fn(),
        queen: { findFirst: vi.fn() },
        hive: { findFirst: vi.fn() },
      };
      const svc = new QueensService(
        prisma as unknown as ConstructorParameters<typeof QueensService>[0],
        {} as ConstructorParameters<typeof QueensService>[1],
        { emit: vi.fn() } as unknown as ConstructorParameters<
          typeof QueensService
        >[2],
        {} as ConstructorParameters<typeof QueensService>[3],
      );
      return { svc, prisma };
    };

    it('rejects a target hive in an apiary the user cannot write to', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst.mockResolvedValueOnce({ id: 'q1' });
      prisma.hive.findFirst.mockResolvedValue(null);

      await expect(
        svc.recordTransfer('q1', { toHiveId: 'hive-c' }, filter),
      ).rejects.toThrow(NotFoundException);
      // Checked against the user's writable apiaries, not the selected apiary
      expect(prisma.hive.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'hive-c', apiary: apiaryWriteAccessWhere('user-1') },
        }),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a queen whose apiary the user cannot write to', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst.mockResolvedValueOnce(null);

      await expect(
        svc.recordTransfer('q1', { toHiveId: 'hive-b' }, filter),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.hive.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    const filter = { userId: 'user-1' };
    const existing = {
      id: 'q2',
      hiveId: 'hive-a',
      motherQueenId: null,
      status: 'ACTIVE',
    };

    const makeService = () => {
      const prisma = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        $transaction: (run: (tx: unknown) => unknown) => run(prisma),
        queen: {
          findFirst: vi.fn(),
          update: vi.fn(),
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            ...existing,
            name: null,
            marking: null,
            color: null,
            year: 2025,
            source: null,
            status: 'ACTIVE',
            installedAt: null,
            replacedAt: null,
            statusChangedAt: new Date('2026-01-01T00:00:00Z'),
            cellCappedAt: null,
            emergedAt: null,
            notes: null,
            breeder: null,
            line: null,
            matingType: null,
            matingStation: null,
            matedAt: null,
            gentleness: null,
            hygiene: null,
            swarmResistance: null,
            honeyProduction: null,
            hive: null,
            apiary: null,
            apiaryId: null,
          }),
        },
      };
      const svc = new QueensService(
        prisma as unknown as ConstructorParameters<typeof QueensService>[0],
        {} as ConstructorParameters<typeof QueensService>[1],
        { emit: vi.fn() } as unknown as ConstructorParameters<
          typeof QueensService
        >[2],
        {} as ConstructorParameters<typeof QueensService>[3],
      );
      return { svc, prisma };
    };

    it('leaves dates alone when they are not in the payload', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst.mockResolvedValueOnce(existing);

      await svc.update('q2', { name: 'Bella' }, filter);

      const { data } = prisma.queen.update.mock.calls[0][0];
      expect(data.replacedAt).toBeUndefined();
      expect(data.installedAt).toBeUndefined();
      expect(data.matedAt).toBeUndefined();
    });

    it('stamps statusChangedAt only when the status changes', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst.mockResolvedValue(existing);

      await svc.update('q2', { status: 'ACTIVE' }, filter);
      await svc.update('q2', { status: 'VIRGIN' }, filter);

      const [same, changed] = prisma.queen.update.mock.calls.map(
        ([args]) =>
          (args as { data: { statusChangedAt?: Date } }).data.statusChangedAt,
      );
      expect(same).toBeUndefined();
      expect(changed).toBeInstanceOf(Date);
    });

    it('clears a date sent as null', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst.mockResolvedValueOnce(existing);

      await svc.update('q2', { replacedAt: null }, filter);

      expect(prisma.queen.update.mock.calls[0][0].data.replacedAt).toBeNull();
    });

    it('rejects the queen as her own mother', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst.mockResolvedValueOnce(existing);

      await expect(
        svc.update('q2', { motherQueenId: 'q2' }, filter),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.queen.update).not.toHaveBeenCalled();
    });

    it('rejects a mother the user cannot see', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(null);

      await expect(
        svc.update('q2', { motherQueenId: 'q9' }, filter),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a daughter as the mother (lineage cycle)', async () => {
      const { svc, prisma } = makeService();
      // q2 -> mother q3, whose mother is q2
      prisma.queen.findFirst
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce({ id: 'q3' });
      prisma.$queryRaw.mockResolvedValueOnce([{ found: 1 }]);

      await expect(
        svc.update('q2', { motherQueenId: 'q3' }, filter),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.queen.update).not.toHaveBeenCalled();
    });

    it('accepts a mother from an unrelated line', async () => {
      const { svc, prisma } = makeService();
      prisma.queen.findFirst
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce({ id: 'q3' });

      await svc.update('q2', { motherQueenId: 'q3' }, filter);

      expect(prisma.queen.update.mock.calls[0][0].data.motherQueenId).toBe(
        'q3',
      );
    });
  });
});
