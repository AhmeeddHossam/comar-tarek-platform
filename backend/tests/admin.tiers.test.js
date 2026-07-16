const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, BOGUS_TOKEN } = require('./helpers/testAuth');
const prisma = require('../src/config/db');

describe('Admin Tiers API', () => {
  let admin;
  let gold;
  const qaKey = 'qa_tier_endpoint_test';

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    await prisma.tier.deleteMany({ where: { key: qaKey } });
  });

  afterAll(async () => {
    await prisma.tier.deleteMany({ where: { key: qaKey } });
  });

  describe('GET /api/admin/tiers', () => {
    it('happy path: admin lists tiers including silver/gold', async () => {
      const res = await request(app).get('/api/admin/tiers').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.some((t) => t.key === 'silver')).toBe(true);
      expect(res.body.some((t) => t.key === 'gold')).toBe(true);
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/tiers');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('401 with a bogus/invalid token', async () => {
      const res = await request(app).get('/api/admin/tiers').set('Authorization', `Bearer ${BOGUS_TOKEN}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/tiers').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('POST /api/admin/tiers', () => {
    it('happy path: admin creates a new tier', async () => {
      const res = await request(app)
        .post('/api/admin/tiers')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ key: qaKey, name: 'QA Endpoint Tier', featureFlags: { videos: true, nutrition: false } });
      expect(res.status).toBe(201);
      expect(res.body.key).toBe(qaKey);
    });

    it('401 without a token', async () => {
      const res = await request(app).post('/api/admin/tiers').send({ key: 'x', name: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .post('/api/admin/tiers')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ key: 'client_should_not_create', name: 'nope' });
      expect(res.status).toBe(403);
    });

    it('400 when key is missing', async () => {
      const res = await request(app)
        .post('/api/admin/tiers')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'No Key Tier' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when featureFlags is not an object', async () => {
      const res = await request(app)
        .post('/api/admin/tiers')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ key: 'qa_bad_flags', name: 'Bad Flags', featureFlags: 'not-an-object' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/admin/tiers/:id', () => {
    let tierId;
    beforeAll(async () => {
      const tier = await prisma.tier.findUnique({ where: { key: qaKey } });
      tierId = tier.id;
    });

    it('happy path: admin updates a tier', async () => {
      const res = await request(app)
        .patch(`/api/admin/tiers/${tierId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'QA Endpoint Tier Renamed' });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('QA Endpoint Tier Renamed');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/tiers/${tierId}`).send({ name: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/tiers/${tierId}`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ name: 'x' });
      expect(res.status).toBe(403);
    });

    it('400 when featureFlags is malformed', async () => {
      const res = await request(app)
        .patch(`/api/admin/tiers/${tierId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ featureFlags: ['not', 'an', 'object'] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
