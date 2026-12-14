import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { v4 as uuid } from 'uuid';
import { ActionType } from 'shared-schemas';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApiary, setupApp, setupHive, setupUser } from './fixtures/setup';

// A client that queues writes while offline picks the id and may send the same
// create twice. The repeat must return the stored row and change nothing.
describe('Creates repeated with the same client id', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let me: { userId: string; authCookie: string[] };
  let other: { userId: string; authCookie: string[] };
  let apiaryId: string;
  let hiveId: string;
  let otherHiveId: string;

  const post = (path: string, cookie = me.authCookie) =>
    request(app.getHttpServer()).post(path).set('Cookie', cookie);

  beforeAll(async () => {
    ({ app, prisma } = await setupApp());
    me = await setupUser(app);
    other = await setupUser(app);
    apiaryId = await setupApiary(app, me.userId);
    hiveId = await setupHive(app, apiaryId);
    otherHiveId = await setupHive(app, await setupApiary(app, other.userId));
    await prisma.box.create({
      data: {
        hiveId,
        position: 0,
        frameCount: 5,
        maxFrameCount: 10,
        type: 'BROOD',
      },
    });
  });

  afterAll(async () => {
    // Hives, inspections, actions, todos and quick checks cascade.
    await prisma.apiary.deleteMany({
      where: { userId: { in: [me.userId, other.userId] } },
    });
    await app.close();
  });

  it('stores an inspection once and applies its frame change once', async () => {
    const created: unknown[] = [];
    const onCreated = (event: unknown) => created.push(event);
    const events = app.get(EventEmitter2);
    events.on('inspection.created', onCreated);

    const body = {
      id: uuid(),
      hiveId,
      date: '2026-05-01T10:00:00.000Z',
      notes: 'Added frames',
      actions: [
        {
          type: ActionType.FRAME,
          details: { type: ActionType.FRAME, quantity: 3 },
        },
      ],
    };

    const first = await post('/inspections').send(body).expect(201);
    const second = await post('/inspections').send(body).expect(201);
    events.off('inspection.created', onCreated);

    expect(first.body.id).toBe(body.id);
    expect(second.body).toEqual(first.body);
    expect(created).toHaveLength(1);
    expect(
      await prisma.action.count({ where: { inspectionId: body.id } }),
    ).toBe(1);
    const box = await prisma.box.findFirstOrThrow({ where: { hiveId } });
    expect(box.frameCount).toBe(8);
  });

  it('stores a todo once', async () => {
    const body = { id: uuid(), title: 'Add a super', hiveId };

    const first = await post('/todos').send(body).expect(201);
    const second = await post('/todos').send(body).expect(201);

    expect(first.body.id).toBe(body.id);
    expect(second.body).toEqual(first.body);
    expect(await prisma.todo.count({ where: { hiveId } })).toBe(1);
  });

  it('stores a standalone action once', async () => {
    const body = {
      id: uuid(),
      hiveId,
      type: ActionType.NOTE,
      details: { type: ActionType.NOTE, content: 'Bees bringing in pollen' },
      date: '2026-05-02T09:00:00.000Z',
    };

    const first = await post('/actions').send(body).expect(201);
    const second = await post('/actions').send(body).expect(201);

    expect(first.body.id).toBe(body.id);
    expect(second.body).toEqual(first.body);
    expect(
      await prisma.action.count({ where: { hiveId, inspectionId: null } }),
    ).toBe(1);
  });

  it('stores a quick check once', async () => {
    const body = { id: uuid(), apiaryId, hiveId, note: 'Busy entrance' };

    const first = await post('/quick-checks').send(body).expect(201);
    const second = await post('/quick-checks').send(body).expect(201);

    expect(first.body.id).toBe(body.id);
    expect(second.body).toEqual(first.body);
    expect(await prisma.quickCheck.count({ where: { hiveId } })).toBe(1);
  });

  it("answers 409 for an id that is another user's row", async () => {
    const todoId = uuid();
    await post('/todos', other.authCookie)
      .send({ id: todoId, title: 'Theirs', hiveId: otherHiveId })
      .expect(201);

    const res = await post('/todos')
      .send({ id: todoId, title: 'Mine', hiveId })
      .expect(409);

    expect(JSON.stringify(res.body)).not.toContain('Theirs');
    const stored = await prisma.todo.findUniqueOrThrow({
      where: { id: todoId },
    });
    expect(stored.title).toBe('Theirs');
  });

  it('answers 409 for an inspection id in use elsewhere', async () => {
    const inspectionId = uuid();
    const date = '2026-05-03T10:00:00.000Z';
    await post('/inspections', other.authCookie)
      .send({ id: inspectionId, hiveId: otherHiveId, date })
      .expect(201);

    await post('/inspections')
      .send({ id: inspectionId, hiveId, date })
      .expect(409);
  });

  it('still generates the id when the client sends none', async () => {
    const res = await post('/todos')
      .send({ title: 'No id', hiveId })
      .expect(201);

    expect(res.body.id).toEqual(expect.any(String));
  });
});
