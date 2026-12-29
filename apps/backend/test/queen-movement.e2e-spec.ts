import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { AccountTransferExportRunner } from '../src/account-transfer/account-transfer.export.runner';
import { AccountTransferImportRunner } from '../src/account-transfer/account-transfer.import.runner';
import { setupApp, setupApiary, setupHive, setupUser } from './fixtures/setup';
import { stubStorage } from './fixtures/storage';

type Movement = {
  id: string;
  fromHiveId: string | null;
  fromHiveName: string | null;
  toHiveId: string | null;
  toHiveName: string | null;
  isLinked: boolean;
};

/** Where a queen is follows from her movements, however they change (#30). */
describe('Queen movements (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let me: { userId: string; authCookie: string[] };
  let other: { userId: string; authCookie: string[] };
  let home: string;
  let outyard: string;

  const http = () => request(app.getHttpServer());
  const asMe = (req: request.Test) => req.set('Cookie', me.authCookie);
  const on = (day: string) => `2026-${day}T10:00:00.000Z`;

  const makeHives = async (...apiaries: string[]) =>
    Promise.all(apiaries.map((apiaryId) => setupHive(app, apiaryId)));

  const makeQueen = async (hiveId: string, extra: object = {}) => {
    const res = await asMe(http().post('/queens'))
      .send({ hiveId, year: 2026, installedAt: on('04-01'), ...extra })
      .expect(201);
    return (res.body as { id: string }).id;
  };

  const move = (queenId: string, toHiveId: string | null, day: string) =>
    asMe(http().post(`/queens/${queenId}/transfer`)).send({
      toHiveId,
      movedAt: on(day),
    });

  const getQueen = (id: string) =>
    prisma.queen.findUniqueOrThrow({ where: { id } });

  /** Oldest first. */
  const movementsOf = async (id: string) => {
    const res = await asMe(http().get(`/queens/${id}/history`)).expect(200);
    return (res.body as { movements: Movement[] }).movements.reverse();
  };
  const pathOf = async (id: string) =>
    (await movementsOf(id)).map((m) => [m.fromHiveId, m.toHiveId]);

  beforeAll(async () => {
    ({ app, prisma } = await setupApp());
    me = await setupUser(app);
    other = await setupUser(app);
    home = await setupApiary(app, me.userId);
    outyard = await setupApiary(app, me.userId);
  });

  afterAll(async () => {
    const userIds = [me.userId, other.userId];
    await prisma.apiary.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  });

  it('moves a queen across apiaries and replaces the queen there', async () => {
    const [a, b] = await makeHives(home, outyard);
    const queen = await makeQueen(a, { status: 'VIRGIN' });
    const old = await makeQueen(b);

    await move(queen, b, '05-01').expect(201);

    expect(await getQueen(queen)).toMatchObject({
      hiveId: b,
      apiaryId: outyard,
      status: 'VIRGIN',
      installedAt: new Date(on('05-01')),
    });
    expect(await getQueen(old)).toMatchObject({
      status: 'REPLACED',
      replacedAt: new Date(on('05-01')),
    });
    expect(await pathOf(queen)).toEqual([
      [null, a],
      [a, b],
    ]);
  });

  it('adds a past move to the history only', async () => {
    const [a, b, c] = await makeHives(home, home, outyard);
    const queen = await makeQueen(a);
    const resident = await makeQueen(b);
    await move(queen, c, '06-01').expect(201);

    await move(queen, b, '05-01').expect(201);

    expect(await getQueen(queen)).toMatchObject({
      hiveId: c,
      apiaryId: outyard,
      installedAt: new Date(on('06-01')),
    });
    expect((await getQueen(resident)).status).toBe('ACTIVE');
    expect(await pathOf(queen)).toEqual([
      [null, a],
      [a, b],
      [b, c],
    ]);
    // She was in b by then
    await move(queen, b, '05-10').expect(400);
  });

  it('edits and deletes moves, and she follows', async () => {
    const [a, b, c] = await makeHives(home, home, outyard);
    const queen = await makeQueen(a);
    await move(queen, b, '05-01').expect(201);
    const [, last] = await movementsOf(queen);
    const url = `/queens/${queen}/movements/${last.id}`;

    await asMe(http().patch(url))
      .send({ toHiveId: c, movedAt: on('05-05'), notes: 'Wrong hive' })
      .expect(200);
    expect(await getQueen(queen)).toMatchObject({
      hiveId: c,
      apiaryId: outyard,
      installedAt: new Date(on('05-05')),
    });

    await asMe(http().delete(url)).expect(200);
    expect(await getQueen(queen)).toMatchObject({
      hiveId: a,
      apiaryId: home,
      installedAt: new Date(on('04-01')),
    });

    const [only] = await movementsOf(queen);
    await asMe(http().delete(`/queens/${queen}/movements/${only.id}`)).expect(
      400,
    );
  });

  it('does not put her back into a hive that has another queen', async () => {
    const [a, b] = await makeHives(home, home);
    const queen = await makeQueen(a);
    await move(queen, b, '05-01').expect(201);
    const successor = await makeQueen(a, { installedAt: on('05-02') });
    const [, last] = await movementsOf(queen);

    await asMe(http().delete(`/queens/${queen}/movements/${last.id}`)).expect(
      409,
    );

    expect((await getQueen(queen)).hiveId).toBe(b);
    expect((await getQueen(successor)).status).toBe('ACTIVE');
    expect(await movementsOf(queen)).toHaveLength(2);
  });

  it('lists a stay per row in the history of a hive', async () => {
    const [a, b] = await makeHives(home, outyard);
    const queen = await makeQueen(a);
    await move(queen, b, '05-01').expect(201);
    await move(queen, a, '06-01').expect(201);

    const res = await asMe(http().get(`/queens/hive/${a}/history`)).expect(200);
    const rows = res.body as Record<string, unknown>[];
    expect(rows).toEqual([
      expect.objectContaining({
        id: queen,
        installedAt: on('06-01'),
        replacedAt: null,
      }),
      expect.objectContaining({
        id: queen,
        installedAt: on('04-01'),
        replacedAt: on('05-01'),
      }),
    ]);
    expect(new Set(rows.map((row) => row.stayId)).size).toBe(2);
  });

  it('names apiaries, except those the user has no access to', async () => {
    const [a, b] = await makeHives(home, outyard);
    const queen = await makeQueen(a);
    await move(queen, b, '05-01').expect(201);
    await prisma.apiary.update({
      where: { id: home },
      data: { name: 'Renamed home' },
    });
    const [first, second] = await movementsOf(queen);
    expect(first).toMatchObject({
      toApiaryName: 'Renamed home',
      toApiaryHidden: false,
    });

    // Someone else's queen by now, but she once lived in my apiary
    const foreign = await setupApiary(app, other.userId);
    await prisma.queenMovement.update({
      where: { id: second.id },
      data: { toApiaryId: foreign, toApiaryName: 'Secret' },
    });
    const [, hidden] = await movementsOf(queen);
    expect(hidden).toMatchObject({
      toApiaryId: foreign,
      toApiaryName: null,
      toApiaryHidden: true,
    });
  });

  it('leaves one current queen when several move in at once', async () => {
    const [target, ...sources] = await makeHives(
      ...Array.from({ length: 9 }, () => home),
    );
    const queens = await Promise.all(sources.map((hive) => makeQueen(hive)));

    const results = await Promise.all(
      queens.map((queen) => move(queen, target, '05-01')),
    );

    expect(results.map((res) => res.status)).toEqual(queens.map(() => 201));
    const current = { hiveId: target, status: 'ACTIVE' as const };
    expect(await prisma.queen.count({ where: { hiveId: target } })).toBe(8);
    expect(await prisma.queen.count({ where: current })).toBe(1);
  });

  it('only changes moves of a queen the user can edit', async () => {
    const foreignApiary = await setupApiary(app, other.userId);
    const [a, foreignHive] = await makeHives(home, foreignApiary);
    const queen = await makeQueen(a);
    const second = await makeQueen(a, { status: 'REPLACED' });
    const [first] = await movementsOf(queen);
    const url = `/queens/${queen}/movements/${first.id}`;

    await http().delete(url).set('Cookie', other.authCookie).expect(404);
    await http()
      .patch(url)
      .set('Cookie', other.authCookie)
      .send({ notes: 'x' })
      .expect(404);
    await asMe(http().patch(url)).send({ toHiveId: foreignHive }).expect(404);
    // A movement of another queen
    await asMe(http().patch(`/queens/${second}/movements/${first.id}`))
      .send({ notes: 'x' })
      .expect(404);
  });

  it('records a move made by editing the queen', async () => {
    const [a, b] = await makeHives(home, home);
    const queen = await makeQueen(a);
    const resident = await makeQueen(b);

    await asMe(http().patch(`/queens/${queen}`))
      .send({ hiveId: b })
      .expect(200);
    expect(await pathOf(queen)).toEqual([
      [null, a],
      [a, b],
    ]);
    expect((await getQueen(resident)).status).toBe('REPLACED');

    // Her installation date is the date of that move
    await asMe(http().patch(`/queens/${queen}`))
      .send({ installedAt: on('05-20') })
      .expect(200);
    const last = await prisma.queenMovement.findFirstOrThrow({
      where: { queenId: queen, toHiveId: b },
    });
    expect(last.movedAt).toEqual(new Date(on('05-20')));
    await asMe(http().patch(`/queens/${queen}`))
      .send({ installedAt: on('03-01') })
      .expect(400);
  });

  it('keeps a queen without a hive, status included', async () => {
    const [a] = await makeHives(home);
    const queen = await makeQueen(a);
    await move(queen, null, '05-01').expect(201);

    expect(await getQueen(queen)).toMatchObject({
      hiveId: null,
      apiaryId: home,
      status: 'ACTIVE',
    });
    const list = await asMe(http().get('/queens'))
      .set('x-apiary-id', home)
      .expect(200);
    expect((list.body as { id: string }[]).map((q) => q.id)).toContain(queen);

    const banked = await asMe(http().post('/queens'))
      .set('x-apiary-id', home)
      .send({ year: 2026 })
      .expect(201);
    expect(banked.body).toMatchObject({ hiveId: null, apiaryId: home });
    await asMe(http().post('/queens')).send({ year: 2026 }).expect(400);
  });

  it('starts from the installation date when nothing was recorded', async () => {
    const [a, b, c] = await makeHives(home, home, home);
    const dated = await prisma.queen.create({
      data: { hiveId: a, apiaryId: home, installedAt: new Date(on('04-01')) },
    });
    await move(dated.id, b, '05-01').expect(201);
    expect(await pathOf(dated.id)).toEqual([
      [null, a],
      [a, b],
    ]);

    // Without a date, the caller can say since when
    const undated = await prisma.queen.create({
      data: { hiveId: a, apiaryId: home },
    });
    await asMe(http().post(`/queens/${undated.id}/transfer`))
      .send({
        toHiveId: c,
        movedAt: on('04-15'),
        currentHiveSince: on('05-01'),
      })
      .expect(201);
    expect((await getQueen(undated.id)).hiveId).toBe(a);
    expect(await pathOf(undated.id)).toEqual([
      [null, c],
      [c, a],
    ]);
  });

  describe('records that do not match the hive she is in', () => {
    // As written by the version before movements decided where she is
    const makeLegacyQueen = async () => {
      const [a, b] = await makeHives(home, outyard);
      const queen = await makeQueen(a);
      await prisma.queen.update({
        where: { id: queen },
        data: { hiveId: b, apiaryId: null },
      });
      return { queen, a, b };
    };
    const storedMoves = (queenId: string) =>
      prisma.queenMovement.count({ where: { queenId } });

    it('shows the missing move without storing it', async () => {
      const { queen, a, b } = await makeLegacyQueen();
      const [, missing] = await movementsOf(queen);
      expect(missing).toMatchObject({
        fromHiveId: a,
        toHiveId: b,
        toApiaryId: outyard,
        reason: 'Current hive (move was not recorded)',
      });
      const res = await asMe(http().get(`/queens/hive/${b}/history`));
      expect(res.body).toEqual([
        expect.objectContaining({ id: queen, stayId: missing.id }),
      ]);
      expect(await storedMoves(queen)).toBe(1);
    });

    it('stores the missing move when it is confirmed', async () => {
      const { queen, a, b } = await makeLegacyQueen();
      const [, missing] = await movementsOf(queen);
      const url = `/queens/${queen}/movements/${missing.id}`;
      await asMe(http().patch(url)).send({ reason: null }).expect(200);

      expect(await storedMoves(queen)).toBe(2);
      const [, stored] = await movementsOf(queen);
      expect(stored).toMatchObject({
        fromHiveId: a,
        toHiveId: b,
        reason: null,
      });
      expect((await getQueen(queen)).hiveId).toBe(b);
      // It has an id of its own now
      await asMe(http().patch(url)).send({ reason: 'x' }).expect(404);
    });

    it('takes her back when the missing move is deleted', async () => {
      const { queen, a } = await makeLegacyQueen();
      const [, missing] = await movementsOf(queen);
      await asMe(
        http().delete(`/queens/${queen}/movements/${missing.id}`),
      ).expect(200);
      expect(await getQueen(queen)).toMatchObject({
        hiveId: a,
        apiaryId: home,
      });
      expect(await pathOf(queen)).toEqual([[null, a]]);
    });

    it('lets the apiary of her hive decide who can see her', async () => {
      const { queen } = await makeLegacyQueen();
      const foreign = await setupApiary(app, other.userId);
      await prisma.queen.update({
        where: { id: queen },
        data: { apiaryId: foreign },
      });
      const list = async (cookie: string[]) => {
        const res = await http().get('/queens').set('Cookie', cookie);
        return (res.body as { id: string }[]).map(({ id }) => id);
      };
      expect(await list(me.authCookie)).toContain(queen);
      expect(await list(other.authCookie)).not.toContain(queen);
      await http()
        .patch(`/queens/${queen}`)
        .set('Cookie', other.authCookie)
        .send({ name: 'Mine' })
        .expect(404);
    });

    it('keeps the apiary of the hive she is taken out of', async () => {
      const { queen } = await makeLegacyQueen();
      await move(queen, null, '05-01').expect(201);
      expect(await getQueen(queen)).toMatchObject({
        hiveId: null,
        apiaryId: outyard,
      });
    });

    it('drops both leftover moves of an undone split at once', async () => {
      const [a] = await makeHives(home);
      const queen = await makeQueen(a);
      const movedAt = new Date(on('05-01'));
      const away = await prisma.queenMovement.create({
        data: {
          queenId: queen,
          fromHiveId: a,
          movedAt,
          reason: 'Colony split',
        },
      });
      await prisma.queenMovement.create({
        data: {
          queenId: queen,
          toHiveId: a,
          movedAt,
          reason: 'Undo colony split',
          createdAt: new Date(away.createdAt.getTime() + 1000),
        },
      });
      await asMe(http().delete(`/queens/${queen}/movements/${away.id}`)).expect(
        200,
      );
      expect(await pathOf(queen)).toEqual([[null, a]]);
      expect((await getQueen(queen)).hiveId).toBe(a);
    });
  });

  it('takes her along when the hive changes apiary', async () => {
    const [a] = await makeHives(home);
    const queen = await makeQueen(a);
    await asMe(http().patch(`/hives/${a}`))
      .send({ id: a, apiaryId: outyard })
      .expect(200);
    expect((await getQueen(queen)).apiaryId).toBe(outyard);
  });

  it('keeps queens with a longer story when their hive is deleted', async () => {
    const [a, b] = await makeHives(home, home);
    const traveller = await makeQueen(a);
    const mother = await makeQueen(b, { status: 'REPLACED' });
    const local = await makeQueen(b, { status: 'DEAD' });
    const daughter = await makeQueen(a, { motherQueenId: mother });
    await move(traveller, b, '05-01').expect(201);
    await prisma.hive.update({ where: { id: b }, data: { name: 'Renamed' } });

    await asMe(http().delete(`/hives/${b}/permanent`)).expect(204);

    expect(await prisma.queen.count({ where: { id: local } })).toBe(0);
    expect(await getQueen(traveller)).toMatchObject({
      hiveId: null,
      apiaryId: home,
    });
    const history = await movementsOf(traveller);
    expect(history).toHaveLength(3);
    expect(history[1]).toMatchObject({ toHiveId: null, toHiveName: 'Renamed' });
    expect(history[2]).toMatchObject({
      fromHiveName: 'Renamed',
      toHiveName: null,
    });
    expect((await getQueen(daughter)).motherQueenId).toBe(mother);
  });

  it('exports and imports boxes, queens, moves and mothers across apiaries', async () => {
    stubStorage(app);
    const owner = await setupUser(app);
    const asOwner = (req: request.Test) => req.set('Cookie', owner.authCookie);
    const from = await setupApiary(app, owner.userId);
    const to = await setupApiary(app, owner.userId);
    const [a, b] = await makeHives(from, to);
    await prisma.box.create({
      data: {
        hiveId: a,
        position: 0,
        frameCount: 6,
        type: 'BROOD',
        partitionCount: 2,
      },
    });
    const create = async (body: object) => {
      const res = await asOwner(http().post('/queens'))
        .send({ year: 2026, installedAt: on('04-01'), ...body })
        .expect(201);
      return (res.body as { id: string }).id;
    };
    const mother = await create({ hiveId: a, name: 'Mother' });
    await asOwner(http().post(`/queens/${mother}/transfer`))
      .send({ toHiveId: null, movedAt: on('05-01') })
      .expect(201);
    const daughter = await create({
      hiveId: a,
      name: 'Daughter',
      motherQueenId: mother,
    });
    await asOwner(http().post(`/queens/${daughter}/transfer`))
      .send({ toHiveId: b, movedAt: on('05-01') })
      .expect(201);

    const exportJob = await prisma.accountTransferJob.create({
      data: { userId: owner.userId, type: 'EXPORT' },
    });
    await app.get(AccountTransferExportRunner).run(exportJob.id, owner.userId);
    const { status, resultStorageKey } =
      await prisma.accountTransferJob.findUniqueOrThrow({
        where: { id: exportJob.id },
      });
    expect(status).toBe('COMPLETED');
    const importJob = await prisma.accountTransferJob.create({
      data: {
        userId: owner.userId,
        type: 'IMPORT',
        inputStorageKey: resultStorageKey,
      },
    });
    await app.get(AccountTransferImportRunner).run(importJob.id, owner.userId);

    const [newMother, newDaughter] = await Promise.all(
      ['Mother', 'Daughter'].map((name) =>
        prisma.queen.findFirstOrThrow({
          where: {
            name,
            id: { notIn: [mother, daughter] },
            apiary: { userId: owner.userId },
          },
          include: { movements: { orderBy: { movedAt: 'asc' } } },
        }),
      ),
    );
    expect(newMother.hiveId).toBeNull();
    expect(newMother.movements).toHaveLength(2);
    expect(newDaughter.motherQueenId).toBe(newMother.id);
    const [installed, moved] = newDaughter.movements;
    expect(moved.toHiveId).toBe(newDaughter.hiveId);
    expect(moved.toApiaryId).toBe(newDaughter.apiaryId);
    expect(moved.fromHiveId).toBe(installed.toHiveId);
    expect(moved.fromHiveId).not.toBeNull();
    expect(moved.fromHiveId).not.toBe(a);
    const boxes = await prisma.box.findMany({
      where: { hiveId: moved.fromHiveId ?? undefined },
    });
    expect(boxes).toMatchObject([{ frameCount: 6, partitionCount: 2 }]);

    await prisma.user.delete({ where: { id: owner.userId } });
  });

  describe('split and combine', () => {
    const split = async (hiveId: string, date: string) => {
      const box = await prisma.box.create({
        data: {
          hiveId,
          position: 0,
          frameCount: 10,
          maxFrameCount: 10,
          hasExcluder: false,
          type: 'BROOD',
        },
      });
      const res = await asMe(http().post(`/hives/${hiveId}/split`))
        .send({
          date,
          newHiveName: 'Daughter',
          framesMoved: [{ boxId: box.id, count: 3 }],
          queenDisposition: 'MOVED_TO_NEW',
          queenSource: 'VIRGIN',
        })
        .expect(201);
      return res.body as { splitId: string; newHiveId: string };
    };

    it('takes the move back when the split is undone', async () => {
      const [a] = await makeHives(home);
      const queen = await makeQueen(a);
      const { splitId, newHiveId } = await split(a, on('05-01'));
      expect((await getQueen(queen)).hiveId).toBe(newHiveId);

      const [, moved] = await movementsOf(queen);
      expect(moved.isLinked).toBe(true);
      const url = `/queens/${queen}/movements/${moved.id}`;
      await asMe(http().delete(url)).expect(400);
      await asMe(http().patch(url)).send({ toHiveId: null }).expect(400);
      await asMe(http().patch(url)).send({ notes: 'Fine' }).expect(200);

      await asMe(http().delete(`/hives/${a}/splits/${splitId}`)).expect(200);
      expect(await getQueen(queen)).toMatchObject({
        hiveId: a,
        status: 'ACTIVE',
        installedAt: new Date(on('04-01')),
      });
      expect(await pathOf(queen)).toEqual([[null, a]]);
    });

    it('still moves her when dated before her latest move', async () => {
      const [a] = await makeHives(home);
      const queen = await makeQueen(a);
      const { newHiveId } = await split(a, on('03-01'));
      expect((await getQueen(queen)).hiveId).toBe(newHiveId);
      expect(await pathOf(queen)).toEqual([
        [null, a],
        [a, newHiveId],
      ]);
    });

    it('re-dates her move with the split, and frees it when that is deleted', async () => {
      const [a] = await makeHives(home);
      const queen = await makeQueen(a);
      const { splitId } = await split(a, on('05-01'));
      const action = await prisma.action.findFirstOrThrow({
        where: { hiveId: a, splitAction: { splitId } },
      });

      await asMe(http().put(`/actions/${action.id}`))
        .send({ date: on('05-08') })
        .expect(200);
      expect((await getQueen(queen)).installedAt).toEqual(
        new Date(on('05-08')),
      );

      // The virgin was introduced a few days after the split
      const virgin = await prisma.queen.findFirstOrThrow({
        where: { hiveId: a, status: 'VIRGIN' },
      });
      await asMe(http().patch(`/queens/${virgin.id}`))
        .send({ installedAt: on('05-12') })
        .expect(200);

      await asMe(http().delete(`/actions/${action.id}`)).expect(200);
      expect((await movementsOf(queen)).at(-1)?.isLinked).toBe(false);
    });

    it('links the move of a combine', async () => {
      const [a, b] = await makeHives(home, home);
      const queen = await makeQueen(b);
      const loser = await makeQueen(a);
      await asMe(http().post(`/hives/${a}/combine`))
        .send({
          absorbedHiveId: b,
          date: on('05-01'),
          keptQueenId: queen,
          otherQueenFate: 'DEAD',
          moveBoxes: false,
        })
        .expect(201);
      expect((await getQueen(queen)).hiveId).toBe(a);
      expect((await getQueen(loser)).status).toBe('DEAD');
      expect((await movementsOf(queen)).at(-1)).toMatchObject({
        fromHiveId: b,
        toHiveId: a,
        isLinked: true,
      });
    });
  });
});
