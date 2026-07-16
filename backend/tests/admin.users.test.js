const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, signIn } = require('./helpers/testAuth');
const { getTiers } = require('./helpers/fixtures');
const supabaseAdmin = require('../src/config/supabaseAdmin');
const prisma = require('../src/config/db');

describe('Admin Users API', () => {
  let admin;
  let gold;
  let tiers;
  const throwawayEmail = `qa.throwaway.${Date.now()}@comartarek.com`;
  let throwawayId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    tiers = await getTiers();
  });

  afterAll(async () => {
    if (throwawayId) {
      await prisma.profile.delete({ where: { id: throwawayId } }).catch(() => {});
      await supabaseAdmin.auth.admin.deleteUser(throwawayId).catch(() => {});
    }
  });

  describe('GET /api/admin/users', () => {
    it('happy path: admin lists users with merged email', async () => {
      const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      const goldUser = res.body.find((u) => u.id === gold.userId);
      expect(goldUser).toBeTruthy();
      expect(goldUser.email).toBe(gold.email);
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/users');
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/admin/users', () => {
    it('happy path: admin creates a new client account', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          email: throwawayEmail,
          password: 'Throwaway_Qa!2026',
          name: 'QA Throwaway Client',
          role: 'client',
          tierId: tiers.silver.id,
        });
      expect(res.status).toBe(201);
      expect(res.body.email).toBe(throwawayEmail);
      throwawayId = res.body.id;

      // Chain into a real sign-in as the new account to prove the full loop works.
      const loginRes = await signIn(throwawayEmail, 'Throwaway_Qa!2026');
      expect(loginRes.token).toBeTruthy();
    });

    it('401 without a token', async () => {
      const res = await request(app).post('/api/admin/users').send({ email: 'x@x.com', password: 'password123' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ email: 'nope@x.com', password: 'password123', role: 'client', tierId: tiers.silver.id });
      expect(res.status).toBe(403);
    });

    it('400 when password is missing/too short', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email: 'shortpw@x.com', password: '123' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when role=client and tierId is missing', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email: 'notier@x.com', password: 'password123', role: 'client' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when role is an invalid value', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email: 'badrole@x.com', password: 'password123', role: 'superadmin' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/admin/users/:id', () => {
    it('happy path', async () => {
      const res = await request(app).get(`/api/admin/users/${gold.userId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(gold.userId);
    });

    it('401 without a token', async () => {
      const res = await request(app).get(`/api/admin/users/${gold.userId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get(`/api/admin/users/${gold.userId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('404 for a non-existent id', async () => {
      const res = await request(app)
        .get('/api/admin/users/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/admin/users/:id', () => {
    it('happy path: admin updates a user', async () => {
      const res = await request(app)
        .patch(`/api/admin/users/${throwawayId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'QA Throwaway Client Renamed' });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('QA Throwaway Client Renamed');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/users/${throwawayId}`).send({ name: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/users/${throwawayId}`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ name: 'x' });
      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/admin/users/:id (soft-deactivate)', () => {
    it('401 without a token', async () => {
      const res = await request(app).delete(`/api/admin/users/${throwawayId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).delete(`/api/admin/users/${throwawayId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('happy path: deactivates the account, and its token is immediately rejected', async () => {
      const throwawayAuth = await signIn(throwawayEmail, 'Throwaway_Qa!2026');

      const res = await request(app).delete(`/api/admin/users/${throwawayId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(204);

      const profile = await prisma.profile.findUnique({ where: { id: throwawayId } });
      expect(profile.isActive).toBe(false);

      // Defense-in-depth: auth.js itself rejects a deactivated account's still-valid JWT.
      const meRes = await request(app).get('/api/client/me').set('Authorization', `Bearer ${throwawayAuth.token}`);
      expect(meRes.status).toBe(401);
      expect(meRes.body.error.code).toBe('UNAUTHENTICATED');
    });
  });
});
