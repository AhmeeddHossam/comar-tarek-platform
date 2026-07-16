const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, testSilver } = require('./helpers/testAuth');
const prisma = require('../src/config/db');

describe('Client Progress API', () => {
  let admin;
  let gold;
  let silver;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    silver = await testSilver();
  });

  afterAll(async () => {
    await prisma.progressLog.deleteMany({ where: { clientId: { in: [gold.userId, silver.userId] } } });
  });

  describe('POST /api/client/progress', () => {
    afterEach(async () => {
      await prisma.progressLog.deleteMany({ where: { clientId: gold.userId } });
    });

    it('happy path: weight-only entry', async () => {
      const res = await request(app)
        .post('/api/client/progress')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ weightKg: 80.5 });
      expect(res.status).toBe(201);
      expect(res.body.weightKg).toBe(80.5);
      expect(res.body.clientId).toBe(gold.userId);
    });

    it('happy path: measurements + note, no weight', async () => {
      const res = await request(app)
        .post('/api/client/progress')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ measurements: { waistCm: 85, chestCm: 100 }, note: 'fasted' });
      expect(res.status).toBe(201);
      expect(res.body.weightKg).toBeNull();
      expect(res.body.measurements).toEqual({ waistCm: 85, chestCm: 100 });
      expect(res.body.note).toBe('fasted');
    });

    it('happy path: not tier-gated — Silver can log too', async () => {
      const res = await request(app)
        .post('/api/client/progress')
        .set('Authorization', `Bearer ${silver.token}`)
        .send({ weightKg: 65 });
      expect(res.status).toBe(201);
      await prisma.progressLog.delete({ where: { id: res.body.id } });
    });

    it('401 without a token', async () => {
      const res = await request(app).post('/api/client/progress').send({ weightKg: 80 });
      expect(res.status).toBe(401);
    });

    it('400 when nothing is provided (no weightKg/measurements/photoUrl)', async () => {
      const res = await request(app).post('/api/client/progress').set('Authorization', `Bearer ${gold.token}`).send({});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when weightKg is not a positive number', async () => {
      const res = await request(app)
        .post('/api/client/progress')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ weightKg: -5 });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when loggedAt is in the future', async () => {
      const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const res = await request(app)
        .post('/api/client/progress')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ weightKg: 80, loggedAt: future });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/client/progress', () => {
    afterEach(async () => {
      await prisma.progressLog.deleteMany({ where: { clientId: gold.userId } });
    });

    it('happy path: returns own logs newest first', async () => {
      await request(app).post('/api/client/progress').set('Authorization', `Bearer ${gold.token}`).send({ weightKg: 80, loggedAt: '2026-01-01T00:00:00.000Z' });
      await request(app).post('/api/client/progress').set('Authorization', `Bearer ${gold.token}`).send({ weightKg: 79, loggedAt: '2026-01-02T00:00:00.000Z' });

      const res = await request(app).get('/api/client/progress').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(new Date(res.body[0].loggedAt).getTime()).toBeGreaterThan(new Date(res.body[1].loggedAt).getTime());
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/client/progress');
      expect(res.status).toBe(401);
    });

    it("does not return another client's logs", async () => {
      await request(app).post('/api/client/progress').set('Authorization', `Bearer ${gold.token}`).send({ weightKg: 80 });
      const res = await request(app).get('/api/client/progress').set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe('DELETE /api/client/progress/:id', () => {
    it('happy path: deletes own log', async () => {
      const created = await request(app).post('/api/client/progress').set('Authorization', `Bearer ${gold.token}`).send({ weightKg: 80 });
      const res = await request(app).delete(`/api/client/progress/${created.body.id}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(204);
      const gone = await prisma.progressLog.findUnique({ where: { id: created.body.id } });
      expect(gone).toBeNull();
    });

    it('401 without a token', async () => {
      const res = await request(app).delete('/api/client/progress/00000000-0000-0000-0000-000000000000');
      expect(res.status).toBe(401);
    });

    it("404 when trying to delete another client's log", async () => {
      const created = await request(app).post('/api/client/progress').set('Authorization', `Bearer ${gold.token}`).send({ weightKg: 80 });
      const res = await request(app).delete(`/api/client/progress/${created.body.id}`).set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(404);

      const stillThere = await prisma.progressLog.findUnique({ where: { id: created.body.id } });
      expect(stillThere).not.toBeNull();
      await prisma.progressLog.delete({ where: { id: created.body.id } });
    });

    it('404 for a non-existent log id', async () => {
      const res = await request(app)
        .delete('/api/client/progress/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(404);
    });
  });
});
