const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold } = require('./helpers/testAuth');
const prisma = require('../src/config/db');

describe('Admin Programs API', () => {
  let admin;
  let gold;
  let videoId;
  let programId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();

    const video = await prisma.video.create({
      data: { title: 'QA Programs Test Video', status: 'ready', providerAssetId: `qa-programs-${Date.now()}`, uploadedById: admin.userId },
    });
    videoId = video.id;
  });

  afterAll(async () => {
    await prisma.program.deleteMany({ where: { clientId: gold.userId } });
    await prisma.video.deleteMany({ where: { uploadedById: admin.userId } });
  });

  describe('POST /api/admin/programs', () => {
    it('401 without a token', async () => {
      const res = await request(app).post('/api/admin/programs').send({ clientId: gold.userId, title: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .post('/api/admin/programs')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ clientId: gold.userId, title: 'x' });
      expect(res.status).toBe(403);
    });

    it('400 when clientId is missing', async () => {
      const res = await request(app)
        .post('/api/admin/programs')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'No Client Program' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when clientId does not reference an existing client', async () => {
      const res = await request(app)
        .post('/api/admin/programs')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ clientId: '00000000-0000-0000-0000-000000000000', title: 'Bogus Client Program' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when an exercise is missing required fields', async () => {
      const res = await request(app)
        .post('/api/admin/programs')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          clientId: gold.userId,
          title: 'Bad Exercise Program',
          exercises: [{ weekNumber: 1, dayLabel: 'Day 1', name: 'Bench Press' }], // missing sets/reps
        });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('happy path: admin creates a workout program', async () => {
      const res = await request(app)
        .post('/api/admin/programs')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          clientId: gold.userId,
          title: 'QA Endpoint Test Program',
          exercises: [
            { weekNumber: 1, dayLabel: 'Day 1', name: 'Bench Press', videoId, sets: 3, reps: '8-10', targetWeightKg: 40, order: 0 },
            { weekNumber: 1, dayLabel: 'Day 1', name: 'Squat', sets: 3, reps: '8-10', order: 1 },
            { weekNumber: 1, dayLabel: 'Day 2', name: 'Deadlift', sets: 3, reps: '5', targetWeightKg: 60, order: 0 },
          ],
        });
      expect(res.status).toBe(201);
      programId = res.body.id;
      expect(res.body.exercises).toHaveLength(3);
      expect(res.body.exercises.find((e) => e.name === 'Bench Press').videoId).toBe(videoId);
    });

    it('creating a second program deactivates the first (one active program per client)', async () => {
      const res = await request(app)
        .post('/api/admin/programs')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          clientId: gold.userId,
          title: 'QA Second Program',
          exercises: [{ weekNumber: 1, dayLabel: 'Day 1', name: 'Row', sets: 3, reps: '10', order: 0 }],
        });
      expect(res.status).toBe(201);
      const secondId = res.body.id;

      const first = await prisma.program.findUnique({ where: { id: programId } });
      expect(first.isActive).toBe(false);
      const second = await prisma.program.findUnique({ where: { id: secondId } });
      expect(second.isActive).toBe(true);

      // Restore programId as the active one for subsequent tests.
      await prisma.program.update({ where: { id: secondId }, data: { isActive: false } });
      await prisma.program.update({ where: { id: programId }, data: { isActive: true } });
    });
  });

  describe('GET /api/admin/programs', () => {
    it('happy path', async () => {
      const res = await request(app).get('/api/admin/programs').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.some((p) => p.id === programId)).toBe(true);
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/programs');
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/programs').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/admin/programs/client/:clientId', () => {
    it('happy path', async () => {
      const res = await request(app)
        .get(`/api/admin/programs/client/${gold.userId}`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(programId);
    });

    it('401 without a token', async () => {
      const res = await request(app).get(`/api/admin/programs/client/${gold.userId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .get(`/api/admin/programs/client/${gold.userId}`)
        .set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('404 when the client has no active program', async () => {
      const res = await request(app)
        .get('/api/admin/programs/client/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/admin/programs/:id', () => {
    it('happy path — proves route ordering does not swallow "client" as an :id', async () => {
      const res = await request(app).get(`/api/admin/programs/${programId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(programId);
      expect(res.body.exercises).toHaveLength(3);
    });

    it('401 without a token', async () => {
      const res = await request(app).get(`/api/admin/programs/${programId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get(`/api/admin/programs/${programId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('404 for a non-existent program id', async () => {
      const res = await request(app)
        .get('/api/admin/programs/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/admin/programs/:id', () => {
    it('happy path', async () => {
      const res = await request(app)
        .patch(`/api/admin/programs/${programId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'QA Endpoint Test Program Renamed' });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('QA Endpoint Test Program Renamed');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/programs/${programId}`).send({ title: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/programs/${programId}`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ title: 'x' });
      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/admin/programs/:id (soft-deactivate)', () => {
    it('401 without a token', async () => {
      const res = await request(app).delete(`/api/admin/programs/${programId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).delete(`/api/admin/programs/${programId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('happy path', async () => {
      const res = await request(app).delete(`/api/admin/programs/${programId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(204);
      const program = await prisma.program.findUnique({ where: { id: programId } });
      expect(program.isActive).toBe(false);
    });
  });
});
