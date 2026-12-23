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

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY_MS).toISOString();

beforeAll(async () => {
  ({ app, prisma } = await setupApp());
  ({ userId, authCookie } = await setupUser(app));
  apiaryId = await setupApiary(app, userId);
});

beforeEach(async () => {
  hiveId = await setupHive(app, apiaryId);
});

afterAll(async () => {
  await prisma.apiary.deleteMany({ where: { userId } });
  await app.close();
});

const send = (method: 'post' | 'put' | 'patch' | 'delete', url: string) =>
  request(app.getHttpServer())
    [method](url)
    .set('Cookie', authCookie)
    .set('x-apiary-id', apiaryId);

const record = async (details: CreateAction['details'], days = 0) => {
  const { body } = await send('post', '/actions')
    .send({ hiveId, type: details.type, details, date: daysAgo(days) })
    .expect(201);
  return body as { id: string; details: CreateAction['details'] };
};

const wash = (mites: number, days = 0) =>
  record(
    {
      type: ActionType.VARROA_COUNT,
      method: 'ALCOHOL_WASH',
      mites,
      sampleSize: 300,
    },
    days,
  );

const alerts = (type: string, status: 'ACTIVE' | 'DISMISSED' = 'ACTIVE') =>
  prisma.alert.findMany({ where: { hiveId, type, status } });

it('stores a non-chemical varroa measure', async () => {
  const details = {
    type: ActionType.VARROA_CONTROL as const,
    method: 'BROOD_BREAK' as const,
    frames: null,
    days: 25,
  };
  const created = await record(details);
  expect(created.details).toEqual(details);

  const { body } = await send('put', `/actions/${created.id}`)
    .send({
      type: ActionType.VARROA_CONTROL,
      details: {
        ...details,
        method: 'DRONE_BROOD_REMOVAL',
        frames: 2,
        days: null,
      },
    })
    .expect(200);
  expect(body).toMatchObject({
    details: { method: 'DRONE_BROOD_REMOVAL', frames: 2, days: null },
  });
});

it('raises a high-count alert and clears it once a measure is recorded', async () => {
  await wash(12, 2);
  const [alert] = await alerts('varroa_high');
  expect(alert.message).toContain('4% infestation (threshold 3%)');

  const control = await record(
    { type: ActionType.VARROA_CONTROL, method: 'BROOD_REMOVAL' },
    1,
  );
  expect(await alerts('varroa_high')).toHaveLength(0);

  await send('delete', `/actions/${control.id}`).expect(200);
  expect(await alerts('varroa_high')).toHaveLength(1);
});

it('raises no alert when the count and its treatment are saved together', async () => {
  await Promise.all([
    wash(12),
    record(
      {
        type: ActionType.TREATMENT,
        product: 'Formic Pro',
        unit: 'pcs',
        quantity: 2,
      },
      -0.01,
    ),
  ]);
  expect(await alerts('varroa_high')).toHaveLength(0);
});

it('keeps a dismissed alert dismissed until the next high count', async () => {
  await wash(12, 2);
  const [alert] = await alerts('varroa_high');
  await send('post', `/alerts/${alert.id}/dismiss`);
  expect(await alerts('varroa_high', 'DISMISSED')).toHaveLength(1);

  // An unrelated re-check does not bring it back
  await wash(1, 10);
  expect(await alerts('varroa_high')).toHaveLength(0);

  await wash(15);
  expect((await alerts('varroa_high'))[0].message).toContain('5% infestation');
});

it('alerts for a count recorded in an inspection', async () => {
  const { body } = await send('post', '/inspections')
    .send({
      hiveId,
      date: daysAgo(1),
      actions: [
        {
          type: ActionType.VARROA_COUNT,
          details: {
            type: ActionType.VARROA_COUNT,
            method: 'SUGAR_ROLL',
            mites: 9,
            sampleSize: 300,
          },
        },
      ],
    })
    .expect(201);
  expect(await alerts('varroa_high')).toHaveLength(1);

  await send('delete', `/inspections/${body.id}`).expect(200);
  expect(await alerts('varroa_high')).toHaveLength(0);
});

it('applies the apiary thresholds and the opt-in reminder', async () => {
  await wash(3, 40);
  expect(await alerts('varroa_high')).toHaveLength(0);
  expect(await alerts('varroa_count_overdue')).toHaveLength(0);

  const update = async (varroa: object) => {
    await send('patch', `/apiaries/${apiaryId}`)
      .send({ settings: { varroa } })
      .expect(200);
  };
  await update({ thresholdPercent: 1, reminderDays: 30 });
  // Settings changes re-check the hives in the background
  await vi.waitFor(async () => {
    expect(await alerts('varroa_high')).toHaveLength(1);
    expect(await alerts('varroa_count_overdue')).toHaveLength(1);
  });

  await update({ thresholdPercent: null, reminderDays: null });
  await vi.waitFor(async () => {
    expect(await alerts('varroa_high')).toHaveLength(0);
    expect(await alerts('varroa_count_overdue')).toHaveLength(0);
  });
});
