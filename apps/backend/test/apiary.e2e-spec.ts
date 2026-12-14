import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';
import { getRandomApiary } from './fixtures/apiary';
import { createTestUser, loginAndGetCookie } from './helpers/auth';

describe('Apiaries (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authCookie: string[];
  let userId: string;
  let testApiaryId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();

    prisma = app.get(PrismaService);

    const testUser = await createTestUser(prisma, {
      email: 'apiary-test-user@example.com',
      password: 'password123',
    });
    userId = testUser.id;

    authCookie = await loginAndGetCookie(
      app,
      'apiary-test-user@example.com',
      'password123',
    );
  });

  afterAll(async () => {
    // Clean up after tests
    await prisma.apiary.deleteMany({
      where: { userId },
    });
    await prisma.user.deleteMany({
      where: { id: userId },
    });
    await app.close();
  });

  it('should create a new apiary', async () => {
    const response = await request(app.getHttpServer())
      .post('/apiaries')
      .set('Cookie', authCookie)
      .send({
        name: 'My Test Apiary',
        location: 'Backyard',
        latitude: 35.6895,
        longitude: 139.6917,
      })
      .expect(201);

    // Check response
    expect(response.body).toHaveProperty('id');
    expect(response.body.name).toBe('My Test Apiary');
    expect(response.body.location).toBe('Backyard');
    expect(response.body.latitude).toBe(35.6895);
    expect(response.body.longitude).toBe(139.6917);
    // Inferred from the coordinates (Tokyo).
    expect(response.body.country).toBe('JP');

    // Save the ID for later tests
    testApiaryId = response.body.id;

    // Verify apiary was created in database
    const apiary = await prisma.apiary.findUnique({
      where: { id: testApiaryId },
    });

    expect(apiary).toBeDefined();
    if (apiary) {
      expect(apiary.name).toBe('My Test Apiary');
      expect(apiary.location).toBe('Backyard');
      expect(apiary.latitude).toBe(35.6895);
      expect(apiary.longitude).toBe(139.6917);
      expect(apiary.userId).toBe(userId);
    }
  });

  it('should retrieve all apiaries for the authenticated user', async () => {
    // Create a few more apiaries for this user
    await prisma.apiary.createMany({
      data: [
        {
          ...getRandomApiary({
            userId,
            name: 'Second Apiary',
            location: 'Rooftop',
          }),
        },
        {
          ...getRandomApiary({
            userId,
            name: 'Third Apiary',
            location: 'Farm',
          }),
        },
      ],
    });

    const response = await request(app.getHttpServer())
      .get('/apiaries')
      .set('Cookie', authCookie)
      .expect(200);

    // Should have at least 3 apiaries (including the one created in the previous test)
    expect(response.body.apiaries.length).toBeGreaterThanOrEqual(3);

    // Check if our test apiary is in the results
    const foundApiary = response.body.apiaries.find(
      (apiary) => apiary.id === testApiaryId,
    );
    expect(foundApiary).toBeDefined();
    expect(foundApiary.name).toBe('My Test Apiary');
  });

  it('should retrieve a specific apiary by ID', async () => {
    const response = await request(app.getHttpServer())
      .get(`/apiaries/${testApiaryId}`)
      .set('Cookie', authCookie)
      .expect(200);

    expect(response.body.id).toBe(testApiaryId);
    expect(response.body.name).toBe('My Test Apiary');
    expect(response.body.location).toBe('Backyard');
  });

  it('should update an existing apiary', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/apiaries/${testApiaryId}`)
      .set('Cookie', authCookie)
      .send({
        name: 'Updated Apiary Name',
        location: 'New Location',
      })
      .expect(200);

    expect(response.body.id).toBe(testApiaryId);
    expect(response.body.name).toBe('Updated Apiary Name');
    expect(response.body.location).toBe('New Location');

    // Verify the update in database
    const apiary = await prisma.apiary.findUnique({
      where: { id: testApiaryId },
    });

    expect(apiary?.name).toBe('Updated Apiary Name');
    expect(apiary?.location).toBe('New Location');
  });

  it('should keep saved seasons when the settings update omits them', async () => {
    const seasons = [
      {
        id: '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
        name: 'Spring',
        start: { month: 3, day: 1 },
        end: { month: 5, day: 31 },
        inspectionFrequencyDays: 3,
        feeding: { enabled: false },
      },
    ];

    await request(app.getHttpServer())
      .patch(`/apiaries/${testApiaryId}`)
      .set('Cookie', authCookie)
      .send({ settings: { inspectionType: 'data_driven', seasons } })
      .expect(200);

    // The apiary edit form only knows about the inspection type.
    const response = await request(app.getHttpServer())
      .patch(`/apiaries/${testApiaryId}`)
      .set('Cookie', authCookie)
      .send({ name: 'Renamed', settings: { inspectionType: 'subjective' } })
      .expect(200);

    expect(response.body.settings.inspectionType).toBe('subjective');
    expect(response.body.settings.seasons).toHaveLength(1);
    expect(response.body.settings.seasons[0].name).toBe('Spring');
  });

  it('should follow the coordinates with the country', async () => {
    const created = await request(app.getHttpServer())
      .post('/apiaries')
      .set('Cookie', authCookie)
      .send({ name: 'Country Apiary' })
      .expect(201);
    expect(created.body.country).toBeNull();
    const id = created.body.id as string;

    const moved = await request(app.getHttpServer())
      .patch(`/apiaries/${id}`)
      .set('Cookie', authCookie)
      .send({ latitude: 48.1486, longitude: 17.1077 })
      .expect(200);
    expect(moved.body.country).toBe('SK');

    // An update that leaves the coordinates alone keeps the country.
    const renamed = await request(app.getHttpServer())
      .patch(`/apiaries/${id}`)
      .set('Cookie', authCookie)
      .send({ name: 'Renamed Country Apiary' })
      .expect(200);
    expect(renamed.body.country).toBe('SK');

    const cleared = await request(app.getHttpServer())
      .patch(`/apiaries/${id}`)
      .set('Cookie', authCookie)
      .send({ latitude: null, longitude: null })
      .expect(200);
    expect(cleared.body.country).toBeNull();

    await prisma.apiary.delete({ where: { id } });
  });

  it('should delete an apiary', async () => {
    await request(app.getHttpServer())
      .delete(`/apiaries/${testApiaryId}`)
      .set('Cookie', authCookie)
      .expect(200);

    // Verify the apiary was deleted
    const apiary = await prisma.apiary.findUnique({
      where: { id: testApiaryId },
    });

    expect(apiary).toBeNull();
  });

  it('should not retrieve apiaries from another user', async () => {
    const anotherUser = await createTestUser(prisma, {
      email: 'another-user-2@example.com',
      password: 'password123',
    });

    const otherUserApiary = await prisma.apiary.create({
      data: getRandomApiary({ userId: anotherUser.id, name: 'Private Apiary' }),
    });

    // Try to access the other user's apiary
    await request(app.getHttpServer())
      .get(`/apiaries/${otherUserApiary.id}`)
      .set('Cookie', authCookie)
      .expect(404); // Should not find it

    // Clean up the other user
    await prisma.apiary.delete({
      where: { id: otherUserApiary.id },
    });
    await prisma.user.delete({
      where: { id: anotherUser.id },
    });
  });
});
