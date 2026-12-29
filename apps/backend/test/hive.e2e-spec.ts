import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';
import { getRandomApiary } from './fixtures/apiary';
import { getRandomHive } from './fixtures/hive';
import { createTestUser, loginAndGetCookie } from './helpers/auth';
import { HiveStatus, UpdateHive } from 'shared-schemas';

describe('Hives (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authCookie: string[];
  let userId: string;
  let apiaryId: string;
  let testHiveId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();

    prisma = app.get(PrismaService);

    const testUser = await createTestUser(prisma, {
      email: 'hive-test-user@example.com',
      password: 'password123',
    });
    userId = testUser.id;

    authCookie = await loginAndGetCookie(
      app,
      'hive-test-user@example.com',
      'password123',
    );

    // Create a test apiary for the user
    const apiary = await prisma.apiary.create({
      data: getRandomApiary({
        userId,
        name: 'Test Apiary for Hives',
      }),
    });
    apiaryId = apiary.id;
  });

  afterAll(async () => {
    // Clean up after tests
    await prisma.box.deleteMany({
      where: {
        hive: {
          apiary: {
            userId,
          },
        },
      },
    });
    await prisma.hive.deleteMany({
      where: {
        apiary: {
          userId,
        },
      },
    });
    await prisma.apiary.deleteMany({
      where: { userId },
    });
    await prisma.user.deleteMany({
      where: { id: userId },
    });
    await app.close();
  });

  it('should create a new hive', async () => {
    const response = await request(app.getHttpServer())
      .post('/hives')
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId) // Set the apiary context
      .send({
        name: 'My Test Hive',
        notes: 'This is a test hive',
        apiaryId, // Use the created apiary
        installationDate: new Date().toISOString(),
        status: HiveStatus.ACTIVE,
      })
      .expect(201);

    // Check response
    expect(response.body).toHaveProperty('id');

    // Save the ID for later tests
    testHiveId = response.body.id;

    // Verify hive was created in database
    const hive = await prisma.hive.findUnique({
      where: { id: testHiveId },
    });

    expect(hive).toBeDefined();
    if (hive) {
      expect(hive.name).toBe('My Test Hive');
      expect(hive.apiaryId).toBe(apiaryId);
      expect(hive.status).toBe('ACTIVE'); // DB enum might be different from DTO
      expect(hive.notes).toBe('This is a test hive');
    }
  });

  it('should retrieve all hives for a specific apiary', async () => {
    // Create a few more hives for this apiary
    await prisma.hive.createMany({
      data: [
        {
          ...getRandomHive({ apiaryId, name: 'Second Hive' }),
        },
        {
          ...getRandomHive({ apiaryId, name: 'Third Hive' }),
        },
      ],
    });

    // Create a second apiary and hives in it (should not be returned in our test)
    const secondApiary = await prisma.apiary.create({
      data: getRandomApiary({ userId, name: 'Another Test Apiary' }),
    });

    await prisma.hive.create({
      data: getRandomHive({
        apiaryId: secondApiary.id,
        name: 'Hive in another apiary',
      }),
    });

    const response = await request(app.getHttpServer())
      .get('/hives')
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId) // Set the apiary context
      .expect(200);

    // Should have exactly 3 hives (the ones we created for this apiary)
    expect(response.body.length).toBe(3);

    // Check if our test hive is in the results
    const foundHive = response.body.find((hive) => hive.id === testHiveId);
    expect(foundHive).toBeDefined();
    expect(foundHive.name).toBe('My Test Hive');

    // Make sure we don't have hives from other apiaries
    const otherApiaryHives = response.body.filter(
      (hive) => hive.apiaryId !== apiaryId,
    );
    expect(otherApiaryHives.length).toBe(0);
  });

  it('should retrieve a specific hive by ID', async () => {
    const response = await request(app.getHttpServer())
      .get(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    expect(response.body.id).toBe(testHiveId);
    expect(response.body.name).toBe('My Test Hive');
    expect(response.body.notes).toBe('This is a test hive');
    expect(response.body.apiaryId).toBe(apiaryId);

    // Check that boxes array exists (should be empty)
    expect(response.body).toHaveProperty('boxes');
    expect(Array.isArray(response.body.boxes)).toBe(true);
  });

  it('should update an existing hive', async () => {
    const req: UpdateHive = {
      id: testHiveId,
      name: 'Updated Hive Name',
      notes: 'Updated notes',
      status: HiveStatus.INACTIVE,
    };
    const response = await request(app.getHttpServer())
      .patch(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send(req);

    expect(response.body.id).toBe(testHiveId);
    expect(response.body.name).toBe('Updated Hive Name');
    expect(response.body.notes).toBe('Updated notes');
    expect(response.body.status).toBe('INACTIVE');

    // Verify the update in database
    const hive = await prisma.hive.findUnique({
      where: { id: testHiveId },
    });

    expect(hive?.name).toBe('Updated Hive Name');
    expect(hive?.notes).toBe('Updated notes');
    expect(hive?.status).toBe('INACTIVE');
  });

  it('clears the layout position and keeps the installation date', async () => {
    const installationDate = new Date('2024-04-12T10:00:00.000Z');
    await prisma.hive.update({
      where: { id: testHiveId },
      data: { positionRow: 1, positionCol: 2, installationDate },
    });

    const response = await request(app.getHttpServer())
      .patch(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({ id: testHiveId, positionRow: null, positionCol: null })
      .expect(200);

    expect(response.body.positionRow).toBeUndefined();
    expect(response.body.positionCol).toBeUndefined();

    const hive = await prisma.hive.findUnique({ where: { id: testHiveId } });
    expect(hive?.positionRow).toBeNull();
    expect(hive?.positionCol).toBeNull();
    // A partial update must not wipe fields it doesn't mention.
    expect(hive?.installationDate).toEqual(installationDate);
  });

  describe('layout position of a hive that leaves its cell (#371)', () => {
    const position = { positionRow: 1, positionCol: 2 };
    const offLayout = { positionRow: null, positionCol: null };

    const placedHive = () =>
      prisma.hive.create({
        data: { name: 'Placed hive', apiaryId, status: 'ACTIVE', ...position },
      });
    const stored = (id: string) =>
      prisma.hive.findUniqueOrThrow({ where: { id } });
    const patch = (id: string, body: Omit<UpdateHive, 'id'>) =>
      request(app.getHttpServer())
        .patch(`/hives/${id}`)
        .set('Cookie', authCookie)
        .set('x-apiary-id', apiaryId)
        .send({ id, ...body })
        .expect(200);

    it('is cleared when the status is set to archived', async () => {
      const hive = await placedHive();

      await patch(hive.id, { status: HiveStatus.ARCHIVED });
      expect(await stored(hive.id)).toMatchObject(offLayout);

      // Un-archived, it waits under the unpositioned hives.
      await patch(hive.id, { status: HiveStatus.ACTIVE });
      expect(await stored(hive.id)).toMatchObject({
        status: 'ACTIVE',
        ...offLayout,
      });
    });

    it('is cleared by the archive button', async () => {
      const hive = await placedHive();
      await request(app.getHttpServer())
        .delete(`/hives/${hive.id}`)
        .set('Cookie', authCookie)
        .set('x-apiary-id', apiaryId)
        .expect(200);
      expect(await stored(hive.id)).toMatchObject({
        status: 'ARCHIVED',
        ...offLayout,
      });
    });

    it('is cleared by a status change action to archived', async () => {
      const hive = await placedHive();
      await request(app.getHttpServer())
        .post('/actions')
        .set('Cookie', authCookie)
        .set('x-apiary-id', apiaryId)
        .send({
          hiveId: hive.id,
          type: 'STATUS_CHANGE',
          date: new Date().toISOString(),
          details: { type: 'STATUS_CHANGE', toStatus: 'ARCHIVED' },
        })
        .expect(201);
      expect(await stored(hive.id)).toMatchObject({
        status: 'ARCHIVED',
        ...offLayout,
      });
    });

    it('is cleared by a move to another apiary, unless a new one is given', async () => {
      const other = await prisma.apiary.create({
        data: getRandomApiary({ userId, name: 'Second apiary' }),
      });

      const moved = await placedHive();
      await patch(moved.id, { apiaryId: other.id });
      expect(await stored(moved.id)).toMatchObject({
        apiaryId: other.id,
        ...offLayout,
      });

      const placed = await placedHive();
      await patch(placed.id, {
        apiaryId: other.id,
        positionRow: 0,
        positionCol: 3,
      });
      expect(await stored(placed.id)).toMatchObject({
        positionRow: 0,
        positionCol: 3,
      });
    });

    it('is kept by other updates, a dead hive included', async () => {
      const hive = await placedHive();
      // The hive form always sends the apiary, also when it stays the same.
      await patch(hive.id, { apiaryId, status: HiveStatus.DEAD });
      expect(await stored(hive.id)).toMatchObject(position);
    });
  });

  it('stores hive seasons and returns the apiary season template', async () => {
    const hiveSeason = {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Spring',
      start: { month: 3, day: 1 },
      end: { month: 5, day: 31 },
      inspectionFrequencyDays: 5,
      feeding: { enabled: false, targetKg: null },
    };
    const apiarySeason = {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Autumn feeding',
      start: { month: 8, day: 1 },
      end: { month: 10, day: 31 },
      inspectionFrequencyDays: null,
      feeding: { enabled: true, targetKg: 12 },
    };

    await request(app.getHttpServer())
      .patch(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send({
        id: testHiveId,
        settings: {
          seasons: [hiveSeason],
          inspection: { frequencyDays: 7, calendarEnabled: true },
        },
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/apiaries/${apiaryId}`)
      .set('Cookie', authCookie)
      .send({
        settings: {
          inspectionType: 'data_driven',
          seasons: [apiarySeason],
        },
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    expect(response.body.settings.seasons).toHaveLength(1);
    expect(response.body.settings.seasons[0].name).toBe('Spring');
    expect(response.body.apiarySettings.seasons[0].name).toBe('Autumn feeding');
  });

  it('applies the apiary season template to its hives', async () => {
    await request(app.getHttpServer())
      .patch(`/apiaries/${apiaryId}`)
      .set('Cookie', authCookie)
      .send({ settings: { yearRound: { inspectionFrequencyDays: 12 } } })
      .expect(200);

    const applied = await request(app.getHttpServer())
      .post(`/apiaries/${apiaryId}/seasons/apply`)
      .set('Cookie', authCookie)
      .expect(201);

    expect(applied.body.updated).toBeGreaterThan(0);

    const response = await request(app.getHttpServer())
      .get(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    expect(response.body.settings.seasons).toHaveLength(1);
    expect(response.body.settings.seasons[0].name).toBe('Autumn feeding');
    expect(response.body.settings.autumnFeeding).toBeUndefined();
    // The hive owns its schedule now, including the year-round interval.
    expect(response.body.settings.inspection.frequencyDays).toBe(12);
    expect(response.body.settings.inspection.calendarEnabled).toBe(true);
  });

  it('saves partitions with the boxes and returns them', async () => {
    const box = {
      position: 0,
      frameCount: 6,
      maxFrameCount: 10,
      hasExcluder: false,
      type: 'BROOD',
    };
    const saveBoxes = (boxes: object[]) =>
      request(app.getHttpServer())
        .put(`/hives/${testHiveId}/boxes`)
        .set('Cookie', authCookie)
        .set('x-apiary-id', apiaryId)
        .send({ boxes });

    await saveBoxes([
      { ...box, partitionCount: 2 },
      { ...box, position: 1 },
    ]).expect(200);
    await saveBoxes([{ ...box, partitionCount: -1 }]).expect(400);

    const response = await request(app.getHttpServer())
      .get(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);
    expect(response.body.boxes).toMatchObject([
      { frameCount: 6, partitionCount: 2 },
      { frameCount: 6, partitionCount: 0 },
    ]);
  });

  it.skip('should update boxes for a hive', async () => {
    const boxData = {
      boxes: [
        {
          position: 0,
          frameCount: 8,
          maxFrameCount: 10,
          hasExcluder: false,
          type: 'BROOD',
        },
        {
          position: 1,
          frameCount: 6,
          maxFrameCount: 10,
          hasExcluder: true,
          type: 'HONEY',
        },
      ],
    };

    const response = await request(app.getHttpServer())
      .put(`/hives/${testHiveId}/boxes`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .send(boxData)
      .expect(200);

    expect(response.body.id).toBe(testHiveId);
    expect(response.body.boxes[0].position).toBe(0);
    expect(response.body.boxes[0].type).toBe('BROOD');
    expect(response.body.boxes[1].position).toBe(1);
    expect(response.body.boxes[1].type).toBe('HONEY');
    expect(response.body.boxes[1].hasExcluder).toBe(true);

    // Verify in the database
    const boxes = await prisma.box.findMany({
      where: { hiveId: testHiveId },
      orderBy: { position: 'asc' },
    });

    expect(boxes).toHaveLength(2);
    expect(boxes[0].type).toBe('BROOD');
    expect(boxes[1].type).toBe('HONEY');
  });

  it('should delete a hive', async () => {
    await request(app.getHttpServer())
      .delete(`/hives/${testHiveId}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    // Verify the hive was deleted
    const hive = await prisma.hive.findUnique({
      where: { id: testHiveId },
    });

    expect(hive?.status).toBe('ARCHIVED');
  });

  it('should permanently delete a hive with its inspections', async () => {
    const hive = await prisma.hive.create({
      data: getRandomHive({ apiaryId, name: 'Hive to delete permanently' }),
    });
    const inspection = await prisma.inspection.create({
      data: { hiveId: hive.id, date: new Date() },
    });

    await request(app.getHttpServer())
      .delete(`/hives/${hive.id}/permanent`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(204);

    expect(await prisma.hive.findUnique({ where: { id: hive.id } })).toBeNull();
    expect(
      await prisma.inspection.findUnique({ where: { id: inspection.id } }),
    ).toBeNull();
  });

  it("should not permanently delete another user's hive", async () => {
    const otherUser = await createTestUser(prisma, {
      email: 'hive-test-other-user@example.com',
      password: 'password123',
    });
    const otherApiary = await prisma.apiary.create({
      data: getRandomApiary({ userId: otherUser.id, name: 'Not my apiary' }),
    });
    const otherHive = await prisma.hive.create({
      data: getRandomHive({ apiaryId: otherApiary.id, name: 'Kept hive' }),
    });

    try {
      await request(app.getHttpServer())
        .delete(`/hives/${otherHive.id}/permanent`)
        .set('Cookie', authCookie)
        .set('x-apiary-id', apiaryId)
        .expect(404);

      expect(
        await prisma.hive.findUnique({ where: { id: otherHive.id } }),
      ).not.toBeNull();
    } finally {
      // Cascades to the other user's apiary and hive.
      await prisma.user.delete({ where: { id: otherUser.id } });
    }
  });

  it('should not fetch archived hives', async () => {
    // Create an archived hive
    const archivedHive = await prisma.hive.create({
      data: getRandomHive({
        apiaryId,
        name: 'Archived Hive',
        status: HiveStatus.ARCHIVED,
      }),
    });

    // Try to fetch it
    const res = await request(app.getHttpServer())
      .get(`/hives`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);
    res.body.forEach((hive: any) => {
      expect(hive.status).not.toBe('ARCHIVED');
    });
  });

  it('should fetch archived hives with query param includeInactive=true', async () => {
    // Create an archived hive
    const archivedHive = await prisma.hive.create({
      data: getRandomHive({
        apiaryId,
        name: 'Archived Hive',
        status: HiveStatus.ARCHIVED,
      }),
    });

    // Try to fetch it
    const res = await request(app.getHttpServer())
      .get(`/hives`)
      .query({ includeInactive: true })
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId)
      .expect(200);

    expect(res.body.length).toBeGreaterThan(0);
    const archivedHiveResponse = res.body.find(
      (hive: any) => hive.id === archivedHive.id,
    );
    expect(archivedHiveResponse).toBeDefined();
  });

  it('should not allow access to hives in a different apiary', async () => {
    // Create a new apiary
    const otherApiary = await prisma.apiary.create({
      data: getRandomApiary({ userId, name: 'Other Apiary' }),
    });

    // Create a hive in that apiary
    const otherHive = await prisma.hive.create({
      data: getRandomHive({
        apiaryId: otherApiary.id,
        name: 'Hive in other apiary',
      }),
    });

    // Try to access it with the wrong apiary context
    await request(app.getHttpServer())
      .get(`/hives/${otherHive.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', apiaryId) // Using our original apiary ID
      .expect(404); // Should get not found

    // But should work with the correct apiary ID
    const response = await request(app.getHttpServer())
      .get(`/hives/${otherHive.id}`)
      .set('Cookie', authCookie)
      .set('x-apiary-id', otherApiary.id) // Using the correct apiary ID
      .expect(200);

    expect(response.body.id).toBe(otherHive.id);
    expect(response.body.name).toBe('Hive in other apiary');
  });

  it('should accept apiaryId as query parameter', async () => {
    // Create a hive
    const queryTestHive = await prisma.hive.create({
      data: getRandomHive({
        apiaryId,
        name: 'Hive for query param test',
      }),
    });

    // Try to access it with apiaryId as query parameter instead of header
    const response = await request(app.getHttpServer())
      .get(`/hives/${queryTestHive.id}?apiaryId=${apiaryId}`)
      .set('Cookie', authCookie)
      // Not setting x-apiary-id header
      .expect(200);

    expect(response.body.id).toBe(queryTestHive.id);
    expect(response.body.name).toBe('Hive for query param test');
  });

  it('should not allow access to hives with invalid apiary context', async () => {
    // Try with non-existent apiary ID
    await request(app.getHttpServer())
      .get('/hives')
      .set('Cookie', authCookie)
      .set('x-apiary-id', '00000000-0000-0000-0000-000000000000')
      .expect(404);

    // Without any apiary context the list spans every apiary the user can
    // access (the header is only a filter on @ApiaryOptional() handlers).
    const response = await request(app.getHttpServer())
      .get('/hives')
      .set('Cookie', authCookie)
      // No x-apiary-id header or query param
      .expect(200);
    expect(Array.isArray(response.body)).toBe(true);
    // Hives from every apiary of this user are listed (this file created a
    // second apiary with a hive earlier), not only the first apiary's.
    const apiaryIds = new Set(
      response.body.map((h: { apiaryId: string }) => h.apiaryId),
    );
    expect(apiaryIds.has(apiaryId)).toBe(true);
    expect(apiaryIds.size).toBeGreaterThan(1);
  });
});
