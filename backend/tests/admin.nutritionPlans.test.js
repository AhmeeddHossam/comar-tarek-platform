const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold } = require('./helpers/testAuth');
const prisma = require('../src/config/db');

describe('Admin Nutrition Plans API', () => {
  let admin;
  let gold;
  let foodId;
  let planId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    const food = await prisma.foodItem.create({
      data: { name: 'QA Plan Food', servingSizeGrams: 100, calories: 100, proteinG: 10, carbsG: 10, fatG: 2, createdById: admin.userId },
    });
    foodId = food.id;
  });

  afterAll(async () => {
    await prisma.nutritionPlan.deleteMany({ where: { clientId: gold.userId } });
    await prisma.foodItem.deleteMany({ where: { createdById: admin.userId } });
  });

  describe('POST /api/admin/nutrition-plans', () => {
    it('401 without a token', async () => {
      const res = await request(app).post('/api/admin/nutrition-plans').send({ clientId: gold.userId, title: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ clientId: gold.userId, title: 'x' });
      expect(res.status).toBe(403);
    });

    it('400 when clientId is missing', async () => {
      const res = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'No Client Plan' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when clientId does not reference an existing client', async () => {
      const res = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ clientId: '00000000-0000-0000-0000-000000000000', title: 'Bogus Client Plan' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when an item is missing grams', async () => {
      const res = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          clientId: gold.userId,
          title: 'Bad Item Plan',
          meals: [{ name: 'Breakfast', items: [{ foodItemId: foodId }] }],
        });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('happy path: admin creates a nutrition plan', async () => {
      const res = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          clientId: gold.userId,
          title: 'QA Endpoint Test Plan',
          meals: [{ name: 'Breakfast', order: 0, items: [{ foodItemId: foodId, grams: 150 }] }],
        });
      expect(res.status).toBe(201);
      planId = res.body.id;
      expect(res.body.meals[0].items[0].originalFoodItemId).toBe(foodId);
    });
  });

  describe('GET /api/admin/nutrition-plans', () => {
    it('happy path', async () => {
      const res = await request(app).get('/api/admin/nutrition-plans').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.some((p) => p.id === planId)).toBe(true);
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/nutrition-plans');
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/nutrition-plans').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/admin/nutrition-plans/client/:clientId', () => {
    it('happy path', async () => {
      const res = await request(app)
        .get(`/api/admin/nutrition-plans/client/${gold.userId}`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(planId);
    });

    it('401 without a token', async () => {
      const res = await request(app).get(`/api/admin/nutrition-plans/client/${gold.userId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .get(`/api/admin/nutrition-plans/client/${gold.userId}`)
        .set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('404 when the client has no active plan', async () => {
      const res = await request(app)
        .get('/api/admin/nutrition-plans/client/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/admin/nutrition-plans/:id', () => {
    it('happy path — proves route ordering does not swallow "client" as an :id', async () => {
      const res = await request(app).get(`/api/admin/nutrition-plans/${planId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(planId);
    });

    it('401 without a token', async () => {
      const res = await request(app).get(`/api/admin/nutrition-plans/${planId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get(`/api/admin/nutrition-plans/${planId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('404 for a non-existent plan id', async () => {
      const res = await request(app)
        .get('/api/admin/nutrition-plans/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/admin/nutrition-plans/:id', () => {
    it('happy path', async () => {
      const res = await request(app)
        .patch(`/api/admin/nutrition-plans/${planId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'QA Endpoint Test Plan Renamed' });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('QA Endpoint Test Plan Renamed');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/nutrition-plans/${planId}`).send({ title: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/nutrition-plans/${planId}`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ title: 'x' });
      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/admin/nutrition-plans/:id (soft-deactivate)', () => {
    it('401 without a token', async () => {
      const res = await request(app).delete(`/api/admin/nutrition-plans/${planId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).delete(`/api/admin/nutrition-plans/${planId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('happy path', async () => {
      const res = await request(app).delete(`/api/admin/nutrition-plans/${planId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(204);
      const plan = await prisma.nutritionPlan.findUnique({ where: { id: planId } });
      expect(plan.isActive).toBe(false);
    });
  });
});
