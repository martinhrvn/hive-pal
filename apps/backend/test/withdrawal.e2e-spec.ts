import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { ActionType, CreateAction } from 'shared-schemas';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApiary, setupApp, setupHive, setupUser } from './fixtures/setup';

let app: INestApplication;
let prisma: PrismaService;
let authCookie: string[];
let userId: string;
let apiaryId: string;
let hiveId: string;
let productId: string;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString();

beforeAll(async () => {
  ({ app, prisma } = await setupApp());
  ({ userId, authCookie } = await setupUser(app));
  apiaryId = await setupApiary(app, userId);
  const product = await prisma.treatmentProduct.create({
    data: {
      userId,
      name: 'Test strips',
      physicalForm: 'STRIP',
      withdrawalPeriodDays: 10,
    },
  });
  productId = product.id;
});

beforeEach(async () => {
  hiveId = await setupHive(app, apiaryId);
});

afterAll(async () => {
  await prisma.apiary.deleteMany({ where: { userId } });
  await prisma.treatmentProduct.deleteMany({ where: { userId } });
  await app.close();
});

const send = (method: 'get' | 'post' | 'put' | 'patch', url: string) =>
  request(app.getHttpServer())
    [method](url)
    .set('Cookie', authCookie)
    .set('x-apiary-id', apiaryId);

const treat = async (startDays: number, extra: object = {}) => {
  const details = {
    type: ActionType.TREATMENT,
    product: 'Test strips',
    productId,
    quantity: 2,
    unit: 'pcs',
    ...extra,
  } as CreateAction['details'];
  const { body } = await send('post', '/actions')
    .send({
      hiveId,
      type: ActionType.TREATMENT,
      details,
      date: daysFromNow(startDays),
    })
    .expect(201);
  return body as { id: string; details: Record<string, unknown> };
};

const withdrawals = async (from: number, to: number) => {
  const { body } = await send('get', `/apiaries/${apiaryId}/withdrawals`)
    .query({ from: daysFromNow(from), to: daysFromNow(to) })
    .expect(200);
  return (body as { hiveId: string; until: string }[]).filter(
    (w) => w.hiveId === hiveId,
  );
};

it('stores, returns and updates the treatment record fields', async () => {
  const fields = {
    endDate: daysFromNow(-1),
    batchNumber: 'LOT-42',
    supplier: 'Vet Supplies Ltd',
    prescriptionNumber: 'RX-7',
    prescribingVet: 'Dr. Bee',
  };
  const created = await treat(-20, fields);
  expect(created.details).toMatchObject(fields);

  const { body } = await send('put', `/actions/${created.id}`)
    .send({
      type: ActionType.TREATMENT,
      details: { ...created.details, batchNumber: 'LOT-43', endDate: null },
    })
    .expect(200);
  expect(body.details).toMatchObject({ batchNumber: 'LOT-43' });
  expect(body.details.endDate).toBeUndefined();
});

it('counts the hive withdrawal from the end of the treatment', async () => {
  // 10 days counted from the start would have passed 10 days ago.
  const endDate = daysFromNow(-2);
  await treat(-20, { endDate });
  const { body } = await send('get', `/hives/${hiveId}/treatment-summary`);
  expect(body.withdrawal).toEqual({
    inWithdrawal: true,
    until: new Date(new Date(endDate).getTime() + 10 * DAY_MS).toISOString(),
    product: { id: productId, name: 'Test strips' },
  });
});

it('lists the hives in withdrawal on the harvest day', async () => {
  await treat(-20, { endDate: daysFromNow(-2) });
  expect(await withdrawals(-0.5, 0.5)).toEqual([
    {
      hiveId,
      until: expect.any(String),
      product: { id: productId, name: 'Test strips' },
    },
  ]);
  // Before the treatment started, and after the withdrawal has passed
  expect(await withdrawals(-30, -29)).toEqual([]);
  expect(await withdrawals(9, 10)).toEqual([]);
});

it("does not list another user's apiary", async () => {
  await treat(-1);
  const other = await setupUser(app);
  await request(app.getHttpServer())
    .get(`/apiaries/${apiaryId}/withdrawals`)
    .set('Cookie', other.authCookie)
    .expect(404);
});

describe('a treatment that would end before it starts', () => {
  const details = (endDays: number) => ({
    type: ActionType.TREATMENT,
    product: 'Test strips',
    quantity: 2,
    unit: 'pcs',
    endDate: daysFromNow(endDays),
  });

  it('is rejected when created', async () => {
    await send('post', '/actions')
      .send({
        hiveId,
        type: ActionType.TREATMENT,
        date: daysFromNow(-5),
        details: details(-6),
      })
      .expect(400);
  });

  it('is rejected when its end or only its date is changed', async () => {
    const { id } = await treat(-20, { endDate: daysFromNow(-10) });
    await send('put', `/actions/${id}`)
      .send({ type: ActionType.TREATMENT, details: details(-21) })
      .expect(400);
    await send('put', `/actions/${id}`)
      .send({ date: daysFromNow(-9) })
      .expect(400);
    await send('put', `/actions/${id}`)
      .send({ date: daysFromNow(-11) })
      .expect(200);
  });

  it('is checked against the new date of its inspection', async () => {
    const actions = (endDays: number) => [
      { type: ActionType.TREATMENT, details: details(endDays) },
    ];
    await send('post', '/inspections')
      .send({ hiveId, date: daysFromNow(-5), actions: actions(-6) })
      .expect(400);
    const { body } = await send('post', '/inspections')
      .send({ hiveId, date: daysFromNow(-5), actions: actions(-1) })
      .expect(201);
    const { id } = body as { id: string };

    // Moved back in time together with the end: fine, and the action follows.
    const date = daysFromNow(-20);
    await send('patch', `/inspections/${id}`)
      .send({ id, date, actions: actions(-10) })
      .expect(200);
    const action = await prisma.action.findFirstOrThrow({
      where: { inspectionId: id },
    });
    expect(action.date.toISOString()).toBe(date);

    await send('patch', `/inspections/${id}`)
      .send({ id, date: daysFromNow(-9), actions: actions(-10) })
      .expect(400);
  });
});
