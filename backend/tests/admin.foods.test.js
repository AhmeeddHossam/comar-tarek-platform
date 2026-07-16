const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold } = require('./helpers/testAuth');
const prisma = require('../src/config/db');

describe('Admin Foods API', () => {
  let admin;
  let gold;
  let foodAId;
  let foodBId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
  });

  afterAll(async () => {
    await prisma.foodAlternative.deleteMany({ where: { OR: [{ foodItemId: foodAId }, { foodItemId: foodBId }] } });
    await prisma.foodItem.deleteMany({ where: { createdById: admin.userId } });
  });

  describe('GET /api/admin/foods', () => {
    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/foods');
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/foods').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/admin/foods', () => {
    it('happy path: admin creates a food item', async () => {
      const res = await request(app)
        .post('/api/admin/foods')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'QA Endpoint Food A', servingSizeGrams: 100, calories: 100, proteinG: 5, carbsG: 10, fatG: 2 });
      expect(res.status).toBe(201);
      foodAId = res.body.id;

      const res2 = await request(app)
        .post('/api/admin/foods')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'QA Endpoint Food B', servingSizeGrams: 100, calories: 90, proteinG: 4, carbsG: 8, fatG: 1 });
      foodBId = res2.body.id;
    });

    it('401 without a token', async () => {
      const res = await request(app).post('/api/admin/foods').send({ name: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .post('/api/admin/foods')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ name: 'x', servingSizeGrams: 1, calories: 1, proteinG: 1, carbsG: 1, fatG: 1 });
      expect(res.status).toBe(403);
    });

    it('400 when required numeric fields are missing', async () => {
      const res = await request(app)
        .post('/api/admin/foods')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Incomplete Food' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when a numeric field is negative', async () => {
      const res = await request(app)
        .post('/api/admin/foods')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Negative Food', servingSizeGrams: 100, calories: -5, proteinG: 1, carbsG: 1, fatG: 1 });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/admin/foods/:id', () => {
    it('happy path', async () => {
      const res = await request(app)
        .patch(`/api/admin/foods/${foodAId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ calories: 120 });
      expect(res.status).toBe(200);
      expect(res.body.calories).toBe(120);
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/foods/${foodAId}`).send({ calories: 1 });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/foods/${foodAId}`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ calories: 1 });
      expect(res.status).toBe(403);
    });

    it('400 when a numeric field is invalid', async () => {
      const res = await request(app)
        .patch(`/api/admin/foods/${foodAId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ calories: 'not-a-number' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/admin/foods/:id/alternatives', () => {
    it('happy path: sets A<->B as approved alternatives', async () => {
      const res = await request(app)
        .patch(`/api/admin/foods/${foodAId}/alternatives`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ alternativeFoodItemIds: [foodBId] });
      expect(res.status).toBe(200);
      expect(res.body.alternativesFrom.map((a) => a.alternativeFoodItemId)).toEqual([foodBId]);
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/foods/${foodAId}/alternatives`).send({ alternativeFoodItemIds: [] });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/foods/${foodAId}/alternatives`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ alternativeFoodItemIds: [] });
      expect(res.status).toBe(403);
    });

    it('400 when alternativeFoodItemIds is not an array', async () => {
      const res = await request(app)
        .patch(`/api/admin/foods/${foodAId}/alternatives`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ alternativeFoodItemIds: 'nope' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('404 for a non-existent food id', async () => {
      const res = await request(app)
        .patch('/api/admin/foods/00000000-0000-0000-0000-000000000000/alternatives')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ alternativeFoodItemIds: [] });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/admin/foods/:id (soft-deactivate)', () => {
    it('401 without a token', async () => {
      const res = await request(app).delete(`/api/admin/foods/${foodBId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).delete(`/api/admin/foods/${foodBId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('happy path: deactivates rather than hard-deletes', async () => {
      const res = await request(app).delete(`/api/admin/foods/${foodBId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(204);

      const food = await prisma.foodItem.findUnique({ where: { id: foodBId } });
      expect(food).not.toBeNull();
      expect(food.isActive).toBe(false);

      // Deactivated foods must not appear in the client-facing library list.
      const listRes = await request(app).get('/api/admin/foods').set('Authorization', `Bearer ${admin.token}`);
      expect(listRes.body.some((f) => f.id === foodBId)).toBe(false);
    });
  });
});
