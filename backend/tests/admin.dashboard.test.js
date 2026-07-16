const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold } = require('./helpers/testAuth');

describe('Admin Dashboard API', () => {
  let admin;
  let gold;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
  });

  describe('GET /api/admin/dashboard/stats', () => {
    it('happy path: returns overall totals + per-tier breakdown', async () => {
      const res = await request(app).get('/api/admin/dashboard/stats').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(typeof res.body.totalClients).toBe('number');
      expect(typeof res.body.totalActiveClients).toBe('number');
      expect(typeof res.body.totalRevenue).toBe('number');
      expect(Array.isArray(res.body.tiers)).toBe(true);
      for (const tier of res.body.tiers) {
        expect(typeof tier.priceIsSet).toBe('boolean');
        if (!tier.priceIsSet) {
          expect(tier.price).toBeNull();
          expect(tier.revenue).toBe(0);
        }
      }
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/dashboard/stats');
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/dashboard/stats').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });
  });

  // Full "everything at 0 -> topTierId must be null" and "priceIsSet vs real
  // zero" regression scenarios (the real bug fixed in CLAUDE.md §18) are
  // exercised end-to-end with controlled seeded data in tests/journeys.test.js
  // journey #5, since they require creating/pricing dedicated qa tiers —
  // duplicating that setup here would just be the same fixture twice.
});
