const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, testSilver } = require('./helpers/testAuth');

describe('Client Me API', () => {
  let admin;
  let gold;
  let silver;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    silver = await testSilver();
  });

  describe('GET /api/client/me', () => {
    it('happy path: gold client sees its own profile + tier feature flags', async () => {
      const res = await request(app).get('/api/client/me').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(gold.userId);
      expect(res.body.role).toBe('client');
      expect(res.body.tier.key).toBe('gold');
      expect(res.body.tier.featureFlags.nutrition).toBe(true);
    });

    it('happy path: silver client sees nutrition:false', async () => {
      const res = await request(app).get('/api/client/me').set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(200);
      expect(res.body.tier.key).toBe('silver');
      expect(res.body.tier.featureFlags.nutrition).toBe(false);
    });

    it('happy path: admin has no tier (null)', async () => {
      const res = await request(app).get('/api/client/me').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.role).toBe('admin');
      expect(res.body.tier).toBeNull();
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/client/me');
      expect(res.status).toBe(401);
    });

    it('401 with a malformed bearer token', async () => {
      const res = await request(app).get('/api/client/me').set('Authorization', 'Bearer garbage');
      expect(res.status).toBe(401);
    });

    // No 403/role case: this endpoint is deliberately shared by both roles
    // (client.routes.js only requires `auth`, never requireRole) — see CLAUDE.md §5.
  });

  describe('PATCH /api/client/me', () => {
    afterEach(async () => {
      // Restore the seeded name so other tests/files see a stable fixture.
      await request(app).patch('/api/client/me').set('Authorization', `Bearer ${gold.token}`).send({ name: 'QA Test Gold Client' });
    });

    it('happy path: updates only the caller\'s own name', async () => {
      const res = await request(app)
        .patch('/api/client/me')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ name: 'QA Gold Renamed' });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('QA Gold Renamed');

      // Confirm silver's own profile was untouched by gold's update.
      const silverRes = await request(app).get('/api/client/me').set('Authorization', `Bearer ${silver.token}`);
      expect(silverRes.body.name).toBe('QA Test Silver Client');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch('/api/client/me').send({ name: 'x' });
      expect(res.status).toBe(401);
    });

    it('400 when name is an empty string', async () => {
      const res = await request(app).patch('/api/client/me').set('Authorization', `Bearer ${gold.token}`).send({ name: '   ' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when avatarUrl is not a string or null', async () => {
      const res = await request(app)
        .patch('/api/client/me')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ avatarUrl: 12345 });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
