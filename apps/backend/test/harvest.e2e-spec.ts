import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApiary, setupApp, setupHive, setupUser } from './fixtures/setup';

let app: INestApplication;
let prisma: PrismaService;
let authCookie: string[];
let userId: string;
let apiaryId: string;
let hiveId: string;

const TRACEABILITY = {
  lotNumber: 'L-2026-07',
  moisture: 17.8,
  honeyType: 'Linden, forest',
  bestBefore: '2028-06-30',
};

beforeAll(async () => {
  ({ app, prisma } = await setupApp());
  ({ userId, authCookie } = await setupUser(app));
});

beforeEach(async () => {
  apiaryId = await setupApiary(app, userId);
  hiveId = await setupHive(app, apiaryId);
});

afterAll(async () => {
  await prisma.apiary.deleteMany({ where: { userId } });
  await app.close();
});

const send = (method: 'get' | 'put', url: string, cookie = authCookie) =>
  request(app.getHttpServer())
    [method](url)
    .set('Cookie', cookie)
    .set('x-apiary-id', apiaryId);

const lotNamed = (number: string) => ({
  connectOrCreate: {
    where: { userId_number: { userId, number } },
    create: { userId, number },
  },
});

const findLot = async (id: string) => {
  const { lot } = await prisma.harvest.findUniqueOrThrow({
    where: { id },
    include: { lot: true },
  });
  return lot;
};

const createHarvest = ({
  lotNumber,
  ...data
}: Record<string, unknown> & { lotNumber?: string } = {}) =>
  prisma.harvest.create({
    data: {
      ...(lotNumber && { lot: lotNamed(lotNumber) }),
      apiary: { connect: { id: apiaryId } },
      date: new Date(),
      status: 'COMPLETED',
      totalWeight: 10,
      harvestHives: { create: { hiveId, framesTaken: 5 } },
      actions: {
        create: {
          hiveId,
          type: 'HARVEST',
          harvestAction: { create: { amount: 10, unit: 'kg' } },
        },
      },
      ...data,
    },
  });

describe('harvest traceability', () => {
  it('saves all four fields on a completed harvest', async () => {
    const { id } = await createHarvest();

    const { body } = await send('put', `/harvests/${id}/traceability`)
      .send(TRACEABILITY)
      .expect(200);
    expect(body).toMatchObject({ ...TRACEABILITY, status: 'COMPLETED' });

    const { body: reloaded } = await send('get', `/harvests/${id}`).expect(200);
    expect(reloaded).toMatchObject({ ...TRACEABILITY, status: 'COMPLETED' });
    expect(await prisma.action.count({ where: { harvestId: id } })).toBe(1);
  });

  it('clears a field sent as null and leaves omitted fields alone', async () => {
    const { id } = await createHarvest({ lotNumber: 'L-1', moisture: 17.8 });

    const { body } = await send('put', `/harvests/${id}/traceability`)
      .send({ lotNumber: null })
      .expect(200);

    expect(body).not.toHaveProperty('lotNumber');
    expect(body).toHaveProperty('moisture', 17.8);
  });

  it('stores blank text as no value', async () => {
    const { id } = await createHarvest({ lotNumber: 'L-1' });

    await send('put', `/harvests/${id}/traceability`)
      .send({ lotNumber: '   ' })
      .expect(200);

    expect(await findLot(id)).toBeNull();
  });

  it.each([
    { moisture: 101 },
    { moisture: -1 },
    { bestBefore: '2027-02-30' },
    { bestBefore: '2028-06-30T00:00:00.000Z' },
  ])('rejects %j', async (data) => {
    const { id } = await createHarvest();
    await send('put', `/harvests/${id}/traceability`).send(data).expect(400);
  });

  it('rejects users without write access', async () => {
    const { id } = await createHarvest({ lotNumber: 'L-1' });
    const viewer = await setupUser(app);
    const stranger = await setupUser(app);
    await prisma.apiaryMember.create({
      data: {
        apiaryId,
        userId: viewer.userId,
        role: 'VIEWER',
        status: 'ACTIVE',
      },
    });

    // The viewer can read the harvest, so the rejection is about writing.
    await send('get', `/harvests/${id}`, viewer.authCookie).expect(200);
    for (const { authCookie: cookie } of [viewer, stranger]) {
      const { body } = await send('put', `/harvests/${id}/traceability`, cookie)
        .send({ lotNumber: 'changed' })
        .expect(404);
      expect(body.message).toBe('Harvest not found or access denied');
    }

    expect((await findLot(id))?.number).toBe('L-1');
  });

  it('still locks other fields on a completed harvest', async () => {
    const { id } = await createHarvest();
    await send('put', `/harvests/${id}`).send({ notes: 'x' }).expect(400);
  });
});

describe('harvests in reports', () => {
  const twoYearsAgo = () => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 2);
    return date;
  };

  it('lists completed harvests in the period', async () => {
    const reported = await createHarvest({
      ...TRACEABILITY,
      bestBefore: new Date(TRACEABILITY.bestBefore),
      totalWeightUnit: 'lb',
    });
    await createHarvest({ status: 'DRAFT', lotNumber: 'DRAFT-LOT' });
    await createHarvest({ date: twoYearsAgo(), lotNumber: 'OLD-LOT' });

    const { body } = await send(
      'get',
      '/reports/statistics?period=1month',
    ).expect(200);

    expect(body.summary.totalHarvests).toBe(1);
    expect(body.harvests).toEqual([
      {
        harvestId: reported.id,
        date: reported.date.toISOString(),
        weightKg: 4.54,
        ...TRACEABILITY,
      },
    ]);
  });

  it('puts the newest harvest first', async () => {
    const older = await createHarvest({ date: twoYearsAgo() });
    const newer = await createHarvest();

    const { body } = await send('get', '/reports/statistics?period=all').expect(
      200,
    );

    expect(
      body.harvests.map((h: { harvestId: string }) => h.harvestId),
    ).toEqual([newer.id, older.id]);
  });

  it('includes harvests in the CSV and PDF exports', async () => {
    await createHarvest({ lotNumber: 'L-2026-07' });

    const csv = await send('get', '/reports/export/csv?period=all').expect(200);
    expect(csv.text).toContain('\nHarvests\n');
    expect(csv.text).toContain(',10,L-2026-07,');

    const pdf = await send('get', '/reports/export/pdf?period=all')
      .buffer(true)
      .expect(200);
    expect(Buffer.from(pdf.body as Buffer).toString('latin1', 0, 4)).toBe(
      '%PDF',
    );
  });

  it('exports harvest dates in the requested time zone', async () => {
    await createHarvest({
      date: new Date('2026-06-30T22:00:00.000Z'),
      lotNumber: 'L-1',
    });

    const csv = await send(
      'get',
      '/reports/export/csv?period=all&timeZone=Europe/Bratislava',
    ).expect(200);
    expect(csv.text).toContain('\n2026-07-01,10,L-1,');
  });

  it.each(['csv', 'pdf'])(
    'rejects an unknown time zone for %s',
    async (format) => {
      await send(
        'get',
        `/reports/export/${format}?timeZone=Mars/Olympus`,
      ).expect(400);
    },
  );
});
