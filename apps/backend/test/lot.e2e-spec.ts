import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import type { LotResponse } from 'shared-schemas';
import { AccountTransferExportRunner } from '../src/account-transfer/account-transfer.export.runner';
import { AccountTransferImportRunner } from '../src/account-transfer/account-transfer.import.runner';
import { PrismaService } from '../src/prisma/prisma.service';
import { StorageService } from '../src/storage/storage.interface';
import { setupApiary, setupApp, setupHive, setupUser } from './fixtures/setup';

type User = Awaited<ReturnType<typeof setupUser>>;

let app: INestApplication;
let prisma: PrismaService;
let owner: User;
let apiaryId: string;

beforeAll(async () => {
  ({ app, prisma } = await setupApp());
});

beforeEach(async () => {
  owner = await setupUser(app);
  apiaryId = await setupApiary(app, owner.userId);
});

afterAll(async () => {
  await app.close();
});

const send = (
  method: 'get' | 'post' | 'put' | 'delete',
  url: string,
  user = owner,
) => request(app.getHttpServer())[method](url).set('Cookie', user.authCookie);

const createHarvest = async (
  data: Record<string, unknown> = {},
  apiary = apiaryId,
) => {
  const hiveId = await setupHive(app, apiary);
  return prisma.harvest.create({
    data: {
      apiaryId: apiary,
      date: new Date('2026-07-01T10:00:00.000Z'),
      status: 'COMPLETED',
      totalWeight: 10,
      harvestHives: { create: { hiveId, framesTaken: 5 } },
      ...data,
    },
  });
};

const addMember = async (role: 'EDITOR' | 'VIEWER') => {
  const user = await setupUser(app);
  await prisma.apiaryMember.create({
    data: { apiaryId, userId: user.userId, role, status: 'ACTIVE' },
  });
  return user;
};

const generate = (harvestId: string, user = owner) =>
  send('post', `/harvests/${harvestId}/lot`, user).send({});

const createLot = async (data: Record<string, unknown> = {}) => {
  const { body } = await send('post', '/lots').send(data).expect(201);
  return body as LotResponse;
};

const addHarvest = (lotId: string, harvestId: string, user = owner) =>
  send('post', `/lots/${lotId}/harvests`, user).send({ harvestId });

describe('lot numbers', () => {
  it('shares one sequence between the apiaries of an owner', async () => {
    const first = await createHarvest({
      honeyType: 'Linden',
      bestBefore: new Date('2028-06-30'),
    });
    const second = await createHarvest(
      {},
      await setupApiary(app, owner.userId),
    );

    const { body } = await generate(first.id).expect(201);
    expect(body).toMatchObject({ lotNumber: 'L2026-001', status: 'COMPLETED' });
    const { body: other } = await generate(second.id).expect(201);
    expect(other.lotNumber).toBe('L2026-002');

    const { body: lot } = await send('get', `/lots/${body.lotId}`).expect(200);
    expect(lot).toMatchObject({
      honeyType: 'Linden',
      bestBefore: '2028-06-30',
      isPublic: false,
      publicToken: null,
    });
  });

  it('gives parallel requests different numbers', async () => {
    const harvests = await Promise.all(
      Array.from({ length: 8 }, () => createHarvest()),
    );
    const responses = await Promise.all(harvests.map(({ id }) => generate(id)));
    expect(responses.map(({ body }) => body.lotNumber).sort()).toEqual(
      harvests.map((_, i) => `L2026-00${i + 1}`),
    );
  });

  it('generates only one lot for a harvest and does not use up a number', async () => {
    const { id } = await createHarvest();
    const responses = await Promise.all([generate(id), generate(id)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);

    const next = await createHarvest();
    expect((await generate(next.id)).body.lotNumber).toBe('L2026-002');
  });

  it('skips numbers typed by hand and restarts each year', async () => {
    await createLot({ number: 'L2026-001' });
    const harvest = await createHarvest();
    expect((await generate(harvest.id)).body.lotNumber).toBe('L2026-002');

    const older = await createHarvest({ date: new Date('2025-07-01') });
    expect((await generate(older.id)).body.lotNumber).toBe('L2025-001');
  });

  it("uses the owner's pattern when an editor generates", async () => {
    await send('put', '/lots/settings')
      .send({ numberPattern: 'MED-{{seq}}', producerName: 'Apiary Ltd' })
      .expect(200);
    const editor = await addMember('EDITOR');
    await send('put', '/lots/settings', editor)
      .send({ numberPattern: 'MINE-{{seq}}' })
      .expect(200);

    const { id } = await createHarvest();
    const { body } = await generate(id, editor).expect(201);
    expect(body.lotNumber).toBe('MED-001');
    const lot = await prisma.lot.findUniqueOrThrow({
      where: { id: body.lotId },
    });
    expect(lot.userId).toBe(owner.userId);
  });

  it('rejects a pattern without a sequence and an unknown time zone', async () => {
    await send('put', '/lots/settings')
      .send({ numberPattern: 'L{{year}}' })
      .expect(400);
    const { id } = await createHarvest();
    await send('post', `/harvests/${id}/lot`)
      .send({ timeZone: 'Mars/Olympus' })
      .expect(400);
  });

  it('puts harvests with the same typed number in one lot', async () => {
    const harvests = [await createHarvest(), await createHarvest()];
    const bodies: { lotId: string }[] = [];
    for (const { id } of harvests) {
      const { body } = await send('put', `/harvests/${id}/traceability`)
        .send({ lotNumber: 'BLEND' })
        .expect(200);
      bodies.push(body);
    }
    expect(bodies[0].lotId).toBe(bodies[1].lotId);
  });
});

describe('lots', () => {
  it('groups harvests from several apiaries', async () => {
    const lot = await createLot();
    const first = await createHarvest({
      honeyType: 'Linden',
      totalWeightUnit: 'lb',
    });
    const second = await createHarvest(
      { honeyType: 'Forest' },
      await setupApiary(app, owner.userId),
    );
    await addHarvest(lot.id, first.id).expect(201);
    const { body } = await addHarvest(lot.id, second.id).expect(201);
    expect(body).toMatchObject({
      honeyType: 'Linden',
      totalWeight: 14.5,
      totalWeightUnit: 'kg',
      harvestCount: 2,
    });

    const { body: list } = await send('get', '/lots').expect(200);
    expect(list).toEqual([
      expect.objectContaining({ id: lot.id, harvestCount: 2 }),
    ]);

    await send('delete', `/lots/${lot.id}/harvests/${first.id}`).expect(200);
    const { body: after } = await send('get', `/lots/${lot.id}`).expect(200);
    expect(after.harvests).toHaveLength(1);
  });

  it('only offers and accepts harvests that are free and have the same owner', async () => {
    const stranger = await setupUser(app);
    const foreign = await createHarvest(
      {},
      await setupApiary(app, stranger.userId),
    );
    const free = await createHarvest();
    const taken = await createHarvest();
    await generate(taken.id).expect(201);
    const lot = await createLot();

    const { body } = await send(
      'get',
      `/lots/${lot.id}/available-harvests`,
    ).expect(200);
    expect(body.map((h: { id: string }) => h.id)).toEqual([free.id]);
    await addHarvest(lot.id, taken.id).expect(409);
    await addHarvest(lot.id, foreign.id).expect(409);
  });

  it('rejects a number the owner already uses', async () => {
    await createLot({ number: 'A' });
    const lot = await createLot({ number: 'B' });
    await send('post', '/lots').send({ number: 'A' }).expect(409);
    await send('put', `/lots/${lot.id}`).send({ number: 'A' }).expect(409);
  });

  it('keeps the harvests when a lot is deleted', async () => {
    const { id } = await createHarvest();
    const { body } = await generate(id);
    await send('delete', `/lots/${body.lotId}`).expect(200);
    const harvest = await prisma.harvest.findUniqueOrThrow({ where: { id } });
    expect(harvest.lotId).toBeNull();
  });
});

describe('access to lots', () => {
  let lotId: string;

  beforeEach(async () => {
    ({ id: lotId } = await createLot({ number: 'BLEND' }));
    await addHarvest(lotId, (await createHarvest()).id).expect(201);
    const privateApiary = await setupApiary(app, owner.userId);
    await addHarvest(lotId, (await createHarvest({}, privateApiary)).id).expect(
      201,
    );
  });

  it('hides harvests of other apiaries from members', async () => {
    const viewer = await addMember('VIEWER');
    const { body } = await send('get', `/lots/${lotId}`, viewer).expect(200);
    expect(body).toMatchObject({
      canEdit: false,
      isOwner: false,
      totalWeight: 10,
    });
    expect(body.harvests).toHaveLength(1);
    expect(body.harvests[0].apiaryId).toBe(apiaryId);
    await send('put', `/lots/${lotId}`, viewer).send({}).expect(404);
  });

  it('lets editors edit, but not publish or delete', async () => {
    const editor = await addMember('EDITOR');
    await send('put', `/lots/${lotId}`, editor)
      .send({ honeyType: 'Forest' })
      .expect(200);
    await send('put', `/lots/${lotId}/public`, editor)
      .send({ isPublic: true })
      .expect(404);
    await send('delete', `/lots/${lotId}`, editor).expect(404);
  });

  it('is closed to strangers', async () => {
    const stranger = await setupUser(app);
    await send('get', `/lots/${lotId}`, stranger).expect(404);
    await send('put', `/lots/${lotId}`, stranger).send({}).expect(404);
    const { body } = await send('get', '/lots', stranger).expect(200);
    expect(body).toEqual([]);
  });
});

describe('public lots', () => {
  const view = (token: string) =>
    request(app.getHttpServer()).get(`/public/lots/${token}`);
  const setPublic = async (id: string, isPublic: boolean) => {
    const { body } = await send('put', `/lots/${id}/public`)
      .send({ isPublic })
      .expect(200);
    return (body as LotResponse).publicToken as string;
  };

  it('shows exactly the public fields, without a login', async () => {
    await send('put', '/lots/settings')
      .send({ numberPattern: 'L{{seq}}', producerName: 'Apiary Ltd' })
      .expect(200);
    const lot = await createLot({
      number: 'BLEND',
      honeyType: 'Linden',
      bottledAt: '2026-08-01',
      notes: 'private lot note',
    });
    const harvest = await createHarvest({
      moisture: 17.8,
      notes: 'private harvest note',
    });
    await addHarvest(lot.id, harvest.id).expect(201);
    const { name } = await prisma.apiary.findUniqueOrThrow({
      where: { id: apiaryId },
    });

    const { body } = await view(await setPublic(lot.id, true)).expect(200);

    expect(body).toEqual({
      number: 'BLEND',
      honeyType: 'Linden',
      bestBefore: null,
      bottledAt: '2026-08-01',
      totalWeight: 10,
      totalWeightUnit: 'kg',
      producerName: 'Apiary Ltd',
      harvests: [
        {
          date: '2026-07-01T10:00:00.000Z',
          apiaryName: name,
          weight: 10,
          weightUnit: 'kg',
          moisture: 17.8,
          honeyType: null,
          hiveCount: 1,
        },
      ],
    });
  });

  it('keeps the same link when switched off and on', async () => {
    const lot = await createLot();
    const token = await setPublic(lot.id, true);
    await setPublic(lot.id, false);
    await view(token).expect(404);
    expect(await setPublic(lot.id, true)).toBe(token);
    await view(token).expect(200);
  });
});

describe('account transfer', () => {
  it('moves lots with their harvests, but not the public link', async () => {
    const storage = app.get(StorageService);
    let archive = Buffer.alloc(0);
    vi.spyOn(storage, 'isEnabled').mockReturnValue(true);
    vi.spyOn(storage, 'uploadStream').mockImplementation(
      async (_key: string, stream: Readable) => {
        archive = await buffer(stream);
      },
    );
    vi.spyOn(storage, 'getObject').mockImplementation(() =>
      Promise.resolve(Readable.from([archive])),
    );
    vi.spyOn(storage, 'deleteObject').mockResolvedValue(undefined);

    const { id } = await createHarvest({ honeyType: 'Linden' });
    const { body } = await generate(id).expect(201);
    await send('put', `/lots/${body.lotId}`)
      .send({ notes: 'note', honeyType: 'Forest' })
      .expect(200);
    await send('put', `/lots/${body.lotId}/public`)
      .send({ isPublic: true })
      .expect(200);

    const target = await setupUser(app);
    const exportJob = await prisma.accountTransferJob.create({
      data: { userId: owner.userId, type: 'EXPORT' },
    });
    await app.get(AccountTransferExportRunner).run(exportJob.id, owner.userId);
    const importJob = await prisma.accountTransferJob.create({
      data: {
        userId: target.userId,
        type: 'IMPORT',
        inputStorageKey: 'archive.zip',
      },
    });
    await app.get(AccountTransferImportRunner).run(importJob.id, target.userId);

    const lots = await prisma.lot.findMany({
      where: { userId: target.userId },
      include: { harvests: { include: { apiary: true } } },
    });
    expect(lots).toEqual([
      expect.objectContaining({
        number: 'L2026-001',
        honeyType: 'Forest',
        notes: 'note',
        isPublic: false,
        publicToken: null,
        harvests: [
          expect.objectContaining({
            apiary: expect.objectContaining({ userId: target.userId }),
          }),
        ],
      }),
    ]);
  });
});
