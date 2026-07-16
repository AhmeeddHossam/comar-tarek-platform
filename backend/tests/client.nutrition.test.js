const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, testSilver, signIn } = require('./helpers/testAuth');
const { getTiers } = require('./helpers/fixtures');
const prisma = require('../src/config/db');
const supabaseAdmin = require('../src/config/supabaseAdmin');

describe('Client Nutrition API', () => {
  let admin;
  let gold;
  let silver;
  let tiers;
  let rice;
  let potato;
  let unrelatedFood;
  let planId;
  let itemId;

  // Dedicated no-plan gold client, for the "no active plan yet" 404 case —
  // the shared `gold` fixture always has a plan by the time this file's other
  // tests need it.
  let noPlanEmail;
  let noPlanClientId;
  let noPlanAuth;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    silver = await testSilver();
    tiers = await getTiers();

    rice = await prisma.foodItem.create({
      data: { name: 'QA Nutrition Rice', servingSizeGrams: 100, calories: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, createdById: admin.userId },
    });
    potato = await prisma.foodItem.create({
      data: { name: 'QA Nutrition Potato', servingSizeGrams: 100, calories: 87, proteinG: 1.9, carbsG: 20, fatG: 0.1, createdById: admin.userId },
    });
    unrelatedFood = await prisma.foodItem.create({
      data: { name: 'QA Nutrition Unrelated', servingSizeGrams: 100, calories: 200, proteinG: 20, carbsG: 5, fatG: 5, createdById: admin.userId },
    });
    await prisma.foodAlternative.create({ data: { foodItemId: rice.id, alternativeFoodItemId: potato.id } });

    const planRes = await request(app)
      .post('/api/admin/nutrition-plans')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        clientId: gold.userId,
        title: 'QA Client Nutrition Test Plan',
        meals: [{ name: 'Breakfast', order: 0, items: [{ foodItemId: rice.id, grams: 150 }] }],
      });
    planId = planRes.body.id;
    itemId = planRes.body.meals[0].items[0].id;

    noPlanEmail = `qa.noplan.${Date.now()}@comartarek.com`;
    const { data: authData, error } = await supabaseAdmin.auth.admin.createUser({
      email: noPlanEmail,
      password: 'NoPlan_Qa!2026',
      email_confirm: true,
    });
    if (error) throw error;
    noPlanClientId = authData.user.id;
    await prisma.profile.create({ data: { id: noPlanClientId, role: 'client', tierId: tiers.gold.id, name: 'QA No Plan Client' } });
    noPlanAuth = await signIn(noPlanEmail, 'NoPlan_Qa!2026');
  });

  afterAll(async () => {
    await prisma.nutritionPlan.deleteMany({ where: { clientId: gold.userId } });
    await prisma.foodAlternative.deleteMany({ where: { foodItemId: rice.id } });
    await prisma.foodItem.deleteMany({ where: { createdById: admin.userId } });
    await prisma.profile.delete({ where: { id: noPlanClientId } }).catch(() => {});
    await supabaseAdmin.auth.admin.deleteUser(noPlanClientId).catch(() => {});
  });

  describe('GET /api/client/nutrition/my-plan', () => {
    it('happy path: macros are computed correctly at read time (150g rice @130kcal/100g -> 195kcal)', async () => {
      const res = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(200);
      const item = res.body.meals[0].items[0];
      // Mirrors nutrition.service.js's own round1() (rounds to 1 decimal
      // place) so the independently-recomputed expectation matches the
      // service's documented rounding behavior, not raw floating point.
      const round1 = (n) => Math.round(n * 10) / 10;
      expect(item.macros.calories).toBeCloseTo(round1(130 * 1.5), 5);
      expect(item.macros.proteinG).toBeCloseTo(round1(2.7 * 1.5), 5);
      expect(item.macros.carbsG).toBeCloseTo(round1(28 * 1.5), 5);
      expect(item.macros.fatG).toBeCloseTo(round1(0.3 * 1.5), 5);
      expect(item.wasSwapped).toBe(false);
      expect(item.approvedAlternatives.map((f) => f.id).sort()).toEqual([potato.id].sort());
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/client/nutrition/my-plan');
      expect(res.status).toBe(401);
    });

    it('403 TIER_UPGRADE_REQUIRED for silver (nutrition:false)', async () => {
      const res = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });

    it('404 for a gold client with no active plan yet', async () => {
      const res = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${noPlanAuth.token}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/client/nutrition/my-plan/items/:itemId/swap', () => {
    afterEach(async () => {
      // Swap back to the original so each test starts from the same state.
      await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ newFoodItemId: rice.id });
    });

    it('happy path: swap to an approved alternative recalculates macros', async () => {
      const res = await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ newFoodItemId: potato.id });
      expect(res.status).toBe(200);
      expect(res.body.foodItemId).toBe(potato.id);
      expect(res.body.originalFoodItemId).toBe(rice.id);
      expect(res.body.swappedAt).not.toBeNull();

      const planRes = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${gold.token}`);
      const item = planRes.body.meals[0].items[0];
      expect(item.macros.calories).toBeCloseTo(87 * 1.5, 5);
      expect(item.wasSwapped).toBe(true);
    });

    it('400 when swapping to a food that is not an approved alternative (and does not mutate the item)', async () => {
      const res = await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ newFoodItemId: unrelatedFood.id });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_SWAP');

      const item = await prisma.nutritionPlanItem.findUnique({ where: { id: itemId } });
      expect(item.foodItemId).toBe(rice.id);
    });

    it('401 without a token', async () => {
      const res = await request(app).post(`/api/client/nutrition/my-plan/items/${itemId}/swap`).send({ newFoodItemId: potato.id });
      expect(res.status).toBe(401);
    });

    it('403 TIER_UPGRADE_REQUIRED for silver, before the item is even looked up', async () => {
      const res = await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${silver.token}`)
        .send({ newFoodItemId: potato.id });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });

    it('404 for a non-existent item id', async () => {
      const res = await request(app)
        .post('/api/client/nutrition/my-plan/items/00000000-0000-0000-0000-000000000000/swap')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ newFoodItemId: potato.id });
      expect(res.status).toBe(404);
    });

    it("404 when a different client's item id is used (ownership check, not just existence)", async () => {
      // itemId belongs to gold's plan. noPlanAuth is also gold-tier (passes
      // the tier gate) but owns no plan at all, proving swapPlanItem's
      // clientId-scoped query — not just the tier gate — is what's blocking access.
      const res = await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${noPlanAuth.token}`)
        .send({ newFoodItemId: potato.id });
      expect(res.status).toBe(404);
    });
  });
});
