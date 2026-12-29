import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';
import { getRandomApiary } from './fixtures/apiary';
import { createTestUser, loginAndGetCookie } from './helpers/auth';

/**
 * Colony split (Volksteilung / Ableger) — Phase 2 endpoint.
 * Covers frame accounting, queen disposition, the SPLIT action pair, the
 * follow-up todo, and undo (restore + guardrail).
 */
describe('Colony split (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authCookie: string[];
  let userId: string;
  let apiaryId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();

    prisma = app.get(PrismaService);

    const testUser = await createTestUser(prisma, {
      email: 'split-test-user@example.com',
      password: 'password123',
    });
    userId = testUser.id;
    authCookie = await loginAndGetCookie(
      app,
      'split-test-user@example.com',
      'password123',
    );

    const apiary = await prisma.apiary.create({
      data: getRandomApiary({ userId, name: 'Split Test Apiary' }),
    });
    apiaryId = apiary.id;
  });

  afterAll(async () => {
    await prisma.splitAction.deleteMany({
      where: { action: { hive: { apiary: { userId } } } },
    });
    await prisma.action.deleteMany({ where: { hive: { apiary: { userId } } } });
    await prisma.todo.deleteMany({ where: { apiaryId } });
    await prisma.queenMovement.deleteMany({
      where: { queen: { hive: { apiary: { userId } } } },
    });
    await prisma.queen.deleteMany({ where: { hive: { apiary: { userId } } } });
    await prisma.box.deleteMany({ where: { hive: { apiary: { userId } } } });
    await prisma.hive.deleteMany({ where: { apiary: { userId } } });
    await prisma.apiary.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await app.close();
  });

  // Creates a source hive with a single brood box of `frameCount` frames.
  async function makeSourceHive(name: string, frameCount = 10) {
    const hive = await prisma.hive.create({
      data: { name, apiaryId, status: 'ACTIVE' },
    });
    const box = await prisma.box.create({
      data: {
        hiveId: hive.id,
        position: 0,
        frameCount,
        maxFrameCount: 12,
        hasExcluder: false,
        type: 'BROOD',
        partitionCount: 2,
      },
    });
    return { hive, box };
  }

  it('splits a colony: creates the daughter, debits the mother, writes a SPLIT pair and a follow-up todo', async () => {
    const { hive, box } = await makeSourceHive('Mother A', 10);

    const res = await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: new Date().toISOString(),
        newHiveName: 'Ableger A',
        framesMoved: [{ boxId: box.id, count: 3 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
        followUpDays: 24,
      })
      .expect(201);

    expect(res.body).toHaveProperty('splitId');
    expect(res.body.sourceHiveId).toBe(hive.id);
    const newHiveId: string = res.body.newHiveId;

    // Mother debited 10 -> 7
    const motherBox = await prisma.box.findUnique({ where: { id: box.id } });
    expect(motherBox?.frameCount).toBe(7);
    // Partitions stay in the box they were in
    expect(motherBox?.partitionCount).toBe(2);

    // Daughter exists with one brood box of 3 frames + provenance link
    const daughter = await prisma.hive.findUnique({
      where: { id: newHiveId },
      include: { boxes: true },
    });
    expect(daughter?.parentHiveId).toBe(hive.id);
    expect(daughter?.boxes).toHaveLength(1);
    expect(daughter?.boxes[0].frameCount).toBe(3);
    expect(daughter?.boxes[0].partitionCount).toBe(0);
    expect(daughter?.boxes[0].type).toBe('BROOD');

    // SPLIT action pair (one per hive), sharing the splitId
    const splitActions = await prisma.splitAction.findMany({
      where: { splitId: res.body.splitId },
    });
    expect(splitActions).toHaveLength(2);
    expect(splitActions.map((s) => s.role).sort()).toEqual(['NEW', 'SOURCE']);
    expect(splitActions.every((s) => s.framesMoved === 3)).toBe(true);

    // Follow-up todo for the queenless side (the daughter here)
    const todos = await prisma.todo.findMany({ where: { hiveId: newHiveId } });
    expect(todos.length).toBeGreaterThanOrEqual(1);

    // Provenance is exposed on the hive detail endpoint (Phase 4):
    // the daughter reports its mother, and the mother lists the daughter.
    const daughterDetail = await request(app.getHttpServer())
      .get(`/hives/${newHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);
    expect(daughterDetail.body.parentHiveId).toBe(hive.id);
    expect(daughterDetail.body.parentHive?.id).toBe(hive.id);
    expect(daughterDetail.body.parentHive?.name).toBe('Mother A');

    const motherDetail = await request(app.getHttpServer())
      .get(`/hives/${hive.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);
    expect(
      motherDetail.body.offspring.map((o: { id: string }) => o.id),
    ).toContain(newHiveId);
  });

  it('moves the queen to the daughter when queenDisposition = MOVED_TO_NEW', async () => {
    const { hive, box } = await makeSourceHive('Mother B', 10);
    const queen = await prisma.queen.create({
      data: { hiveId: hive.id, apiaryId, status: 'ACTIVE' },
    });

    const res = await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: new Date().toISOString(),
        newHiveName: 'Ableger B',
        framesMoved: [{ boxId: box.id, count: 4 }],
        queenDisposition: 'MOVED_TO_NEW',
      })
      .expect(201);

    const movedQueen = await prisma.queen.findUnique({
      where: { id: queen.id },
    });
    expect(movedQueen?.hiveId).toBe(res.body.newHiveId);
    // The follow-up reminder is now on the (queenless) mother
    const motherTodos = await prisma.todo.findMany({
      where: { hiveId: hive.id },
    });
    expect(motherTodos.length).toBeGreaterThanOrEqual(1);
  });

  it('undoes a split: restores the mother frames and deletes the daughter', async () => {
    const { hive, box } = await makeSourceHive('Mother C', 10);

    const split = await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: new Date().toISOString(),
        newHiveName: 'Ableger C',
        framesMoved: [{ boxId: box.id, count: 5 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
      })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/hives/${hive.id}/splits/${split.body.splitId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    // Mother restored 5 -> back to 10
    const motherBox = await prisma.box.findUnique({ where: { id: box.id } });
    expect(motherBox?.frameCount).toBe(10);

    // Daughter deleted
    const daughter = await prisma.hive.findUnique({
      where: { id: split.body.newHiveId },
    });
    expect(daughter).toBeNull();

    // Split actions gone
    const splitActions = await prisma.splitAction.findMany({
      where: { splitId: split.body.splitId },
    });
    expect(splitActions).toHaveLength(0);
  });

  it('rejects moving more frames than a box holds', async () => {
    const { hive, box } = await makeSourceHive('Mother D', 6);
    await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: new Date().toISOString(),
        newHiveName: 'Ableger D',
        framesMoved: [{ boxId: box.id, count: 99 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
      })
      .expect(400);
  });

  it('re-dating one side of the split re-dates the pair and shifts the reminder', async () => {
    const { hive, box } = await makeSourceHive('Mother E', 10);
    const originalDate = new Date('2026-07-21T10:00:00.000Z');
    await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: originalDate.toISOString(),
        newHiveName: 'Ableger E',
        framesMoved: [{ boxId: box.id, count: 3 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
        followUpDays: 24,
      })
      .expect(201);

    const motherAction = await prisma.action.findFirstOrThrow({
      where: { hiveId: hive.id, type: 'SPLIT' },
      include: { splitAction: true },
    });

    // Back-date the split by 7 days via the generic actions endpoint (this is
    // what the timeline edit dialog calls).
    const newDate = new Date('2026-07-14T10:00:00.000Z');
    const res = await request(app.getHttpServer())
      .put(`/actions/${motherAction.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({ date: newDate.toISOString(), notes: 'corrected date' })
      .expect(200);

    // The split record survives untouched (details are immutable).
    expect(res.body.type).toBe('SPLIT');
    expect(res.body.details.framesMoved).toBe(3);

    // The counterpart entry moved to the same date.
    const pair = await prisma.action.findMany({
      where: { splitAction: { splitId: motherAction.splitAction!.splitId } },
    });
    expect(pair).toHaveLength(2);
    for (const a of pair) {
      expect(a.date.toISOString()).toBe(newDate.toISOString());
    }

    // The follow-up reminder shifted by the same 7 days (24d after new date).
    const daughterId = pair.find((a) => a.hiveId !== hive.id)!.hiveId!;
    const todo = await prisma.todo.findFirstOrThrow({
      where: { hiveId: daughterId, completed: false },
    });
    expect(todo.dueDate!.toISOString()).toBe(
      new Date(newDate.getTime() + 24 * 86_400_000).toISOString(),
    );

    // The daughter's installation date follows the corrected split date.
    const daughter = await prisma.hive.findUniqueOrThrow({
      where: { id: daughterId },
    });
    expect(daughter.installationDate?.toISOString()).toBe(
      newDate.toISOString(),
    );

    // An attempted type/details change is ignored, not applied.
    await request(app.getHttpServer())
      .put(`/actions/${motherAction.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({ type: 'OTHER', details: { type: 'OTHER' } })
      .expect(200);
    const stillSplit = await prisma.action.findUniqueOrThrow({
      where: { id: motherAction.id },
      include: { splitAction: true },
    });
    expect(stillSplit.type).toBe('SPLIT');
    expect(stillSplit.splitAction).not.toBeNull();
  });

  it('creates the daughter at a chosen target apiary, dated to the split', async () => {
    const { hive, box } = await makeSourceHive('Mother G', 10);
    const targetApiary = await prisma.apiary.create({
      data: getRandomApiary({ userId, name: 'Split Target Apiary' }),
    });
    const splitDate = new Date('2026-07-01T12:00:00.000Z');

    const res = await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: splitDate.toISOString(),
        newHiveName: 'Ableger G',
        apiaryId: targetApiary.id,
        framesMoved: [{ boxId: box.id, count: 3 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
      })
      .expect(201);

    const daughter = await prisma.hive.findUniqueOrThrow({
      where: { id: res.body.newHiveId },
    });
    expect(daughter.apiaryId).toBe(targetApiary.id);
    // The daughter colony exists since the (back-dated) split.
    expect(daughter.installationDate?.toISOString()).toBe(
      splitDate.toISOString(),
    );
  });

  it("rejects splitting into an apiary the user doesn't own", async () => {
    const { hive, box } = await makeSourceHive('Mother H', 10);
    await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: new Date().toISOString(),
        newHiveName: 'Ableger H',
        apiaryId: '99999999-9999-4999-8999-999999999999',
        framesMoved: [{ boxId: box.id, count: 3 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
      })
      .expect(404);

    // Nothing was debited from the mother.
    const motherBox = await prisma.box.findUniqueOrThrow({
      where: { id: box.id },
    });
    expect(motherBox.frameCount).toBe(10);
  });

  it('deleting one SPLIT action removes the pair but keeps the hives', async () => {
    const { hive, box } = await makeSourceHive('Mother F', 10);
    const res = await request(app.getHttpServer())
      .post(`/hives/${hive.id}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: new Date().toISOString(),
        newHiveName: 'Ableger F',
        framesMoved: [{ boxId: box.id, count: 4 }],
        queenDisposition: 'STAYED_WITH_SOURCE',
      })
      .expect(201);

    const motherAction = await prisma.action.findFirstOrThrow({
      where: { hiveId: hive.id, type: 'SPLIT' },
      include: { splitAction: true },
    });

    await request(app.getHttpServer())
      .delete(`/actions/${motherAction.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    // Both timeline entries are gone…
    const remaining = await prisma.action.findMany({
      where: {
        hiveId: { in: [hive.id, res.body.newHiveId] },
        type: 'SPLIT',
      },
    });
    expect(remaining).toHaveLength(0);
    const splitRows = await prisma.splitAction.findMany({
      where: { splitId: motherAction.splitAction!.splitId },
    });
    expect(splitRows).toHaveLength(0);

    // …but the hives and their frame changes remain (log-only delete).
    const daughter = await prisma.hive.findUnique({
      where: { id: res.body.newHiveId },
    });
    expect(daughter).not.toBeNull();
    const motherBox = await prisma.box.findUniqueOrThrow({
      where: { id: box.id },
    });
    expect(motherBox.frameCount).toBe(6);
  });

  // Posts a split and returns the response body.
  async function split(hiveId: string, body: Record<string, unknown>) {
    const res = await request(app.getHttpServer())
      .post(`/hives/${hiveId}/split`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        date: '2026-07-01T12:00:00.000Z',
        newHiveName: 'Daughter',
        queenDisposition: 'STAYED_WITH_SOURCE',
        ...body,
      })
      .expect(201);
    return res.body as { splitId: string; newHiveId: string };
  }

  const undo = (hiveId: string, splitId: string) =>
    request(app.getHttpServer())
      .delete(`/hives/${hiveId}/splits/${splitId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId);

  const addBroodBox = (
    hiveId: string,
    position: number,
    variant?: 'DADANT' | 'LANGSTROTH_DEEP',
  ) =>
    prisma.box.create({
      data: {
        hiveId,
        position,
        frameCount: 10,
        maxFrameCount: 10,
        type: 'BROOD',
        variant,
      },
    });

  it('undo returns the frames to the boxes they came from', async () => {
    const { hive, box: lower } = await makeSourceHive('Two boxes', 10);
    const upper = await addBroodBox(hive.id, 1);

    const { splitId, newHiveId } = await split(hive.id, {
      framesMoved: [
        { boxId: upper.id, count: 4 },
        { boxId: lower.id, count: 1 },
      ],
    });
    const frames = async (hiveId: string) =>
      (
        await prisma.box.findMany({
          where: { hiveId },
          orderBy: { position: 'asc' },
        })
      ).map((b) => b.frameCount);
    expect(await frames(hive.id)).toEqual([9, 6]);
    expect(await frames(newHiveId)).toEqual([5]);

    // Editing the boxes recreates them with new ids; undo falls back to their
    // position in the stack.
    await prisma.box.delete({ where: { id: upper.id } });
    const recreated = await addBroodBox(hive.id, 1);
    await prisma.box.update({
      where: { id: recreated.id },
      data: { frameCount: 6 },
    });

    await undo(hive.id, splitId).expect(200);
    expect(await frames(hive.id)).toEqual([10, 10]);
  });

  it('undo of a split without per-box data fills the lowest brood box', async () => {
    const { hive, box: lower } = await makeSourceHive('Older split', 10);
    const upper = await addBroodBox(hive.id, 1);
    const { splitId } = await split(hive.id, {
      framesMoved: [{ boxId: lower.id, count: 3 }],
    });
    await prisma.$executeRaw`UPDATE "SplitAction" SET "framesByBox" = NULL WHERE "splitId" = ${splitId}`;

    await undo(hive.id, splitId).expect(200);
    const boxes = await prisma.box.findMany({ where: { hiveId: hive.id } });
    expect(boxes.find((b) => b.id === lower.id)?.frameCount).toBe(10);
    expect(boxes.find((b) => b.id === upper.id)?.frameCount).toBe(10);
  });

  it('rejects mixing frame sizes and over-moving in several entries', async () => {
    const { hive, box } = await makeSourceHive('Mixed', 10);
    await prisma.box.update({
      where: { id: box.id },
      data: { variant: 'DADANT' },
    });
    const other = await addBroodBox(hive.id, 1, 'LANGSTROTH_DEEP');

    for (const framesMoved of [
      [
        { boxId: box.id, count: 1 },
        { boxId: other.id, count: 1 },
      ],
      [
        { boxId: box.id, count: 6 },
        { boxId: box.id, count: 6 },
      ],
    ]) {
      await request(app.getHttpServer())
        .post(`/hives/${hive.id}/split`)
        .set('Cookie', authCookie)
        .set('x-apiary-id', apiaryId)
        .send({
          date: new Date().toISOString(),
          newHiveName: 'Daughter',
          framesMoved,
          queenDisposition: 'STAYED_WITH_SOURCE',
        })
        .expect(400);
    }
  });

  it('a queen cell is recorded as a virgin queen and checked after 18 days', async () => {
    const { hive, box } = await makeSourceHive('Cell', 10);
    const { newHiveId, splitId } = await split(hive.id, {
      framesMoved: [{ boxId: box.id, count: 3 }],
      queenSource: 'QUEEN_CELL',
      newQueen: { cellCappedAt: '2026-06-28T12:00:00.000Z' },
    });

    const queen = await prisma.queen.findFirstOrThrow({
      where: { hiveId: newHiveId },
      include: { movements: true },
    });
    expect(queen).toMatchObject({
      status: 'VIRGIN',
      year: 2026,
      installedAt: new Date('2026-07-01T12:00:00.000Z'),
      statusChangedAt: new Date('2026-07-01T12:00:00.000Z'),
      cellCappedAt: new Date('2026-06-28T12:00:00.000Z'),
    });
    expect(queen.movements).toHaveLength(1);
    const todo = await prisma.todo.findFirstOrThrow({
      where: { hiveId: newHiveId },
    });
    expect(todo.dueDate?.toISOString()).toBe('2026-07-19T12:00:00.000Z');

    // The source is exposed on the timeline entry; re-dating moves the queen.
    const actions = await request(app.getHttpServer())
      .get('/actions')
      .query({ hiveId: newHiveId, type: 'SPLIT' })
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);
    const [action] = actions.body as {
      id: string;
      details: { queenSource: string };
    }[];
    expect(action.details.queenSource).toBe('QUEEN_CELL');
    await request(app.getHttpServer())
      .put(`/actions/${action.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({ date: '2026-06-30T12:00:00.000Z' })
      .expect(200);
    const redated = await prisma.queen.findUniqueOrThrow({
      where: { id: queen.id },
    });
    expect(redated.installedAt?.toISOString()).toBe('2026-06-30T12:00:00.000Z');

    // Once she has mated, undoing would lose her: it needs a confirmation.
    await prisma.queen.update({
      where: { id: queen.id },
      data: { status: 'ACTIVE' },
    });
    await undo(hive.id, splitId).expect(409);
  });

  it('records a mated queen on the mother and reminds in the apiary of the mother', async () => {
    const { hive, box } = await makeSourceHive('Requeened', 10);
    const oldQueen = await prisma.queen.create({
      data: { hiveId: hive.id, apiaryId, status: 'ACTIVE' },
    });
    const targetApiary = await prisma.apiary.create({
      data: getRandomApiary({ userId, name: 'Out Apiary' }),
    });
    const { splitId, newHiveId } = await split(hive.id, {
      framesMoved: [{ boxId: box.id, count: 3 }],
      apiaryId: targetApiary.id,
      queenDisposition: 'MOVED_TO_NEW',
      queenSource: 'MATED',
      newQueen: { year: 2025 },
    });

    const [newQueen] = await prisma.queen.findMany({
      where: { hiveId: hive.id },
    });
    expect(newQueen).toMatchObject({ status: 'ACTIVE', year: 2025 });
    const todo = await prisma.todo.findFirstOrThrow({
      where: { hiveId: { in: [hive.id, newHiveId] } },
    });
    expect(todo).toMatchObject({
      hiveId: hive.id,
      apiaryId,
      dueDate: new Date('2026-07-08T12:00:00.000Z'),
    });

    // Undo brings the old queen back and removes the new one.
    await undo(hive.id, splitId).expect(200);
    const queens = await prisma.queen.findMany({ where: { hiveId: hive.id } });
    expect(queens.map((q) => q.id)).toEqual([oldQueen.id]);
    expect(await prisma.queen.count({ where: { id: newQueen.id } })).toBe(0);
  });

  it('adds no queen record when the colony raises its own', async () => {
    const { hive, box } = await makeSourceHive('Own queen', 10);
    const { newHiveId } = await split(hive.id, {
      framesMoved: [{ boxId: box.id, count: 3 }],
      queenSource: 'RAISES_OWN',
    });
    expect(await prisma.queen.count({ where: { hiveId: newHiveId } })).toBe(0);
    const todo = await prisma.todo.findFirstOrThrow({
      where: { hiveId: newHiveId },
    });
    expect(todo.dueDate?.toISOString()).toBe('2026-07-25T12:00:00.000Z');
  });
});
