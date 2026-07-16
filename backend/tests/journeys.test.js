// Cross-feature integration journeys — each one exercises several
// controllers/tables/RLS policies together in sequence, proving the system
// works "together end to end" rather than each piece only in isolation.
// See CLAUDE_CODE_PROMPT_full_test_suite.md §3 for the source spec.
const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, signIn } = require('./helpers/testAuth');
const { getTiers } = require('./helpers/fixtures');
const prisma = require('../src/config/db');
const supabaseAdmin = require('../src/config/supabaseAdmin');

const round1 = (n) => Math.round(n * 10) / 10;

// Throwaway accounts/tiers created across journeys, torn down in one place.
const cleanup = { profileIds: [], tierIds: [] };

async function createThrowawayClient({ email, password, name, tierId }) {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await prisma.profile.create({ data: { id: data.user.id, role: 'client', tierId, name } });
  cleanup.profileIds.push(data.user.id);
  return signIn(email, password);
}

describe('Cross-feature journeys', () => {
  let admin;
  let gold;
  let tiers;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    tiers = await getTiers();
  });

  afterAll(async () => {
    await prisma.nutritionPlan.deleteMany({ where: { clientId: { in: cleanup.profileIds } } });
    await prisma.video.deleteMany({ where: { uploadedById: admin.userId } });
    await prisma.foodItem.deleteMany({ where: { createdById: admin.userId } });
    for (const id of cleanup.profileIds) {
      await prisma.profile.delete({ where: { id } }).catch(() => {});
      await supabaseAdmin.auth.admin.deleteUser(id).catch(() => {});
    }
    for (const id of cleanup.tierIds) {
      await prisma.tier.delete({ where: { id } }).catch(() => {});
    }
  });

  describe('Journey 1: Silver client lifecycle', () => {
    let silverAuth;
    let silverVideoId;
    let goldOnlyVideoId;

    it('admin creates a Silver client', async () => {
      const email = `qa.j1silver.${Date.now()}@comartarek.com`;
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email, password: 'J1Silver_Qa!2026', name: 'QA J1 Silver', role: 'client', tierId: tiers.silver.id });
      expect(res.status).toBe(201);
      cleanup.profileIds.push(res.body.id);
      silverAuth = await signIn(email, 'J1Silver_Qa!2026');
    });

    it('client logs in and videos list shows only correctly-assigned videos', async () => {
      const silverVideo = await prisma.video.create({
        data: { title: 'QA J1 Silver Video', status: 'ready', providerAssetId: `qa-j1-silver-${Date.now()}`, uploadedById: admin.userId },
      });
      silverVideoId = silverVideo.id;
      await request(app).patch(`/api/admin/videos/${silverVideoId}/assign`).set('Authorization', `Bearer ${admin.token}`).send({ tierIds: [tiers.silver.id] });

      const goldVideo = await prisma.video.create({
        data: { title: 'QA J1 Gold-Only Video', status: 'ready', providerAssetId: `qa-j1-gold-${Date.now()}`, uploadedById: admin.userId },
      });
      goldOnlyVideoId = goldVideo.id;
      await request(app).patch(`/api/admin/videos/${goldOnlyVideoId}/assign`).set('Authorization', `Bearer ${admin.token}`).send({ tierIds: [tiers.gold.id] });

      const res = await request(app).get('/api/client/videos').set('Authorization', `Bearer ${silverAuth.token}`);
      expect(res.status).toBe(200);
      expect(res.body.some((v) => v.id === silverVideoId)).toBe(true);
      expect(res.body.some((v) => v.id === goldOnlyVideoId)).toBe(false);
    });

    it('nutrition endpoints return 403 TIER_UPGRADE_REQUIRED for Silver', async () => {
      const res = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${silverAuth.token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });

    it("direct RLS query for another client's nutrition_plans is also empty (defense in depth)", async () => {
      // Reuses the shared gold fixture's plan if one exists at this point in
      // the run; if not, the assertion is still meaningful — either way a
      // Silver client must see zero rows for a client_id that isn't their own.
      const { data, error } = await silverAuth.client.from('nutrition_plans').select('*').eq('client_id', gold.userId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });
  });

  describe('Journey 2: Gold client + nutrition + swap', () => {
    let goldAuth;
    let rice;
    let potato;
    let unrelated;
    let planId;
    let itemId;

    it('admin creates a Gold client and builds a nutrition plan', async () => {
      const email = `qa.j2gold.${Date.now()}@comartarek.com`;
      const userRes = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email, password: 'J2Gold_Qa!2026', name: 'QA J2 Gold', role: 'client', tierId: tiers.gold.id });
      expect(userRes.status).toBe(201);
      cleanup.profileIds.push(userRes.body.id);
      goldAuth = await signIn(email, 'J2Gold_Qa!2026');

      rice = await prisma.foodItem.create({
        data: { name: 'QA J2 Rice', servingSizeGrams: 100, calories: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, createdById: admin.userId },
      });
      potato = await prisma.foodItem.create({
        data: { name: 'QA J2 Potato', servingSizeGrams: 100, calories: 87, proteinG: 1.9, carbsG: 20, fatG: 0.1, createdById: admin.userId },
      });
      unrelated = await prisma.foodItem.create({
        data: { name: 'QA J2 Unrelated', servingSizeGrams: 100, calories: 300, proteinG: 30, carbsG: 0, fatG: 10, createdById: admin.userId },
      });
      await request(app)
        .patch(`/api/admin/foods/${rice.id}/alternatives`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ alternativeFoodItemIds: [potato.id] });

      const planRes = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          clientId: userRes.body.id,
          title: 'QA J2 Gold Plan',
          meals: [{ name: 'Breakfast', order: 0, items: [{ foodItemId: rice.id, grams: 150 }] }],
        });
      expect(planRes.status).toBe(201);
      planId = planRes.body.id;
      itemId = planRes.body.meals[0].items[0].id;
    });

    it('client fetches my-plan and macros are computed correctly at read time (independently recomputed, not just non-empty)', async () => {
      const res = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${goldAuth.token}`);
      expect(res.status).toBe(200);
      const item = res.body.meals[0].items[0];
      expect(item.macros.calories).toBeCloseTo(round1(130 * 1.5), 5);
      expect(item.macros.proteinG).toBeCloseTo(round1(2.7 * 1.5), 5);
      expect(item.macros.carbsG).toBeCloseTo(round1(28 * 1.5), 5);
      expect(item.macros.fatG).toBeCloseTo(round1(0.3 * 1.5), 5);
    });

    it('client swaps to a listed alternative — succeeds, original_food_item_id preserved, validated against the ORIGINALLY prescribed food', async () => {
      const res = await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${goldAuth.token}`)
        .send({ newFoodItemId: potato.id });
      expect(res.status).toBe(200);
      expect(res.body.foodItemId).toBe(potato.id);
      expect(res.body.originalFoodItemId).toBe(rice.id);

      const planRes = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${goldAuth.token}`);
      const item = planRes.body.meals[0].items[0];
      expect(item.wasSwapped).toBe(true);
      expect(item.macros.calories).toBeCloseTo(round1(87 * 1.5), 5);
      // Swapping away still offers the swappable set anchored to the
      // ORIGINAL food's alternatives (rice's), not potato's own alternatives
      // (which is empty) — the real bug fixed in CLAUDE.md §18.
      expect(item.approvedAlternatives.map((f) => f.id)).toEqual([rice.id]);
    });

    it('client attempts a swap to a food NOT in food_alternatives — 400 rejected, and the item is not mutated', async () => {
      const before = await prisma.nutritionPlanItem.findUnique({ where: { id: itemId } });

      const res = await request(app)
        .post(`/api/client/nutrition/my-plan/items/${itemId}/swap`)
        .set('Authorization', `Bearer ${goldAuth.token}`)
        .send({ newFoodItemId: unrelated.id });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_SWAP');

      const after = await prisma.nutritionPlanItem.findUnique({ where: { id: itemId } });
      expect(after.foodItemId).toBe(before.foodItemId);
      expect(after.swappedAt?.getTime()).toBe(before.swappedAt?.getTime());
    });
  });

  describe('Journey 3: Video assignment + playback (Cloudflare placeholder creds)', () => {
    let videoId;
    let silverAuth;

    it('admin requests an upload URL — clean 502 CLOUDFLARE_STREAM_ERROR today (documented, not a bug)', async () => {
      const res = await request(app)
        .post('/api/admin/videos/direct-upload-url')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'QA J3 Upload Attempt' });
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('CLOUDFLARE_STREAM_ERROR');
    });

    it('video metadata inserted directly (Prisma), assignment done via the real endpoint, assigned to Gold only', async () => {
      const video = await prisma.video.create({
        data: { title: 'QA J3 Gold-Only Video', status: 'ready', providerAssetId: `qa-j3-${Date.now()}`, uploadedById: admin.userId },
      });
      videoId = video.id;
      const res = await request(app)
        .patch(`/api/admin/videos/${videoId}/assign`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ tierIds: [tiers.gold.id] });
      expect(res.status).toBe(200);

      const email = `qa.j3silver.${Date.now()}@comartarek.com`;
      const userRes = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email, password: 'J3Silver_Qa!2026', name: 'QA J3 Silver', role: 'client', tierId: tiers.silver.id });
      cleanup.profileIds.push(userRes.body.id);
      silverAuth = await signIn(email, 'J3Silver_Qa!2026');
    });

    it('Gold client requests play — authorized, still 502 (placeholder creds) rather than a real signed URL', async () => {
      const res = await request(app).get(`/api/client/videos/${videoId}/play`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('CLOUDFLARE_STREAM_ERROR');
    });

    it('Silver client requests the same video — 404, not 403 (deviation from the original spec assumption, documented in TEST_REPORT.md: the video-existence check and the tier-assignment check are collapsed into one 404 to avoid leaking which videos exist to unauthorized tiers)', async () => {
      const res = await request(app).get(`/api/client/videos/${videoId}/play`).set('Authorization', `Bearer ${silverAuth.token}`);
      expect(res.status).toBe(404);
    });

    // Signed-URL / expired-URL assertions: cannot be exercised until real
    // Cloudflare Stream credentials replace the current placeholders (see
    // CLAUDE.md §7/§17). Written as `.skip` (not omitted) so they activate
    // automatically the moment real creds land, instead of being silently forgotten.
    it.skip('PENDING real Cloudflare creds: play returns a genuine signed manifest URL', async () => {
      const res = await request(app).get(`/api/client/videos/${videoId}/play`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(200);
      expect(res.body.url).toMatch(/^https:\/\/customer-.+\.cloudflarestream\.com\/.+\/manifest\/video\.m3u8$/);
    });

    it.skip('PENDING real Cloudflare creds: an expired signed URL is rejected by Cloudflare on playback', async () => {
      // Would require minting a token with a past `exp` via streamProvider
      // and confirming Cloudflare's edge rejects it — not exercisable against
      // a placeholder account.
    });
  });

  describe('Journey 4: Tier extensibility (zero code changes)', () => {
    let platinumTier;
    let platinumAuth;
    let platinumVideoId;

    it('insert a brand-new tier row directly, with a feature flag on', async () => {
      platinumTier = await prisma.tier.create({
        data: { key: 'qa_platinum', name: 'QA Platinum', featureFlags: { videos: true, nutrition: true, workoutProgram: true } },
      });
      cleanup.tierIds.push(platinumTier.id);
      expect(platinumTier.id).toBeTruthy();
    });

    it('a client on the new tier passes requireTierFeature purely from that row\'s data (no code referencing "platinum")', async () => {
      const email = `qa.j4platinum.${Date.now()}@comartarek.com`;
      const userRes = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email, password: 'J4Platinum_Qa!2026', name: 'QA J4 Platinum', role: 'client', tierId: platinumTier.id });
      cleanup.profileIds.push(userRes.body.id);
      platinumAuth = await signIn(email, 'J4Platinum_Qa!2026');

      // No plan exists yet — a 404 (not 403) proves the tier gate itself
      // passed based solely on the new tier's feature_flags.nutrition=true.
      const res = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${platinumAuth.token}`);
      expect(res.status).toBe(404);
    });

    it('RLS also derives correctly from the new tier alone: a video assigned to Platinum is directly readable by a Platinum client', async () => {
      const video = await prisma.video.create({
        data: { title: 'QA J4 Platinum Video', status: 'ready', providerAssetId: `qa-j4-${Date.now()}`, uploadedById: admin.userId },
      });
      platinumVideoId = video.id;
      await request(app).patch(`/api/admin/videos/${platinumVideoId}/assign`).set('Authorization', `Bearer ${admin.token}`).send({ tierIds: [platinumTier.id] });

      const { data, error } = await platinumAuth.client.from('videos').select('*').eq('id', platinumVideoId);
      expect(error).toBeNull();
      expect(data.length).toBe(1);
    });

    // "grep for hardcoded tier-key strings" is done as a static repo check
    // (not a runtime Jest assertion) — see TEST_REPORT.md §4 for the command
    // run and its result (no hardcoded `=== 'gold'`/`'silver'` gating found
    // outside seed/test/doc files).
  });

  describe('Journey 5: Admin CRUD round-trip — cross-cutting proofs', () => {
    // Per-resource create/read/update/delete is already covered with real DB
    // assertions in tests/admin.{tiers,users,videos,foods,nutritionPlans}.test.js.
    // This journey adds the two checks that only make sense as a cross-feature
    // journey: the "macros never denormalized" read-time recompute round trip,
    // and the dashboard "Top Tier" regression (the real bug fixed in §18).

    it('editing a FoodItem\'s macros instantly corrects every plan using it (proves read-time computation, not stored)', async () => {
      const email = `qa.j5gold.${Date.now()}@comartarek.com`;
      const userRes = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email, password: 'J5Gold_Qa!2026', name: 'QA J5 Gold', role: 'client', tierId: (await getTiers()).gold.id });
      cleanup.profileIds.push(userRes.body.id);
      const clientAuth = await signIn(email, 'J5Gold_Qa!2026');

      const food = await prisma.foodItem.create({
        data: { name: 'QA J5 Food', servingSizeGrams: 100, calories: 100, proteinG: 10, carbsG: 10, fatG: 10, createdById: admin.userId },
      });
      const planRes = await request(app)
        .post('/api/admin/nutrition-plans')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ clientId: userRes.body.id, title: 'QA J5 Plan', meals: [{ name: 'Meal', items: [{ foodItemId: food.id, grams: 200 }] }] });

      const before = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${clientAuth.token}`);
      expect(before.body.meals[0].items[0].macros.calories).toBeCloseTo(200, 5); // 200g @ 100kcal/100g

      await request(app).patch(`/api/admin/foods/${food.id}`).set('Authorization', `Bearer ${admin.token}`).send({ calories: 50 });

      const after = await request(app).get('/api/client/nutrition/my-plan').set('Authorization', `Bearer ${clientAuth.token}`);
      expect(after.body.meals[0].items[0].macros.calories).toBeCloseTo(100, 5); // same 200g, now @ 50kcal/100g — recomputed, not cached
    });

    it('dashboard "Top Tier" regression: with every tier at 0 revenue, topTierId must never crown an empty-but-priced tier over an active-but-unpriced one', async () => {
      const pricedNoClients = await prisma.tier.create({
        data: { key: 'qa_priced_zero_clients', name: 'QA Priced Zero Clients', featureFlags: {}, price: 999.99 },
      });
      const unpricedWithClient = await prisma.tier.create({
        data: { key: 'qa_unpriced_with_client', name: 'QA Unpriced With Client', featureFlags: {} },
      });
      cleanup.tierIds.push(pricedNoClients.id, unpricedWithClient.id);

      const email = `qa.j5dashboard.${Date.now()}@comartarek.com`;
      const userRes = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ email, password: 'J5Dash_Qa!2026', name: 'QA J5 Dashboard Client', role: 'client', tierId: unpricedWithClient.id });
      cleanup.profileIds.push(userRes.body.id);

      const res = await request(app).get('/api/admin/dashboard/stats').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);

      const pricedEntry = res.body.tiers.find((t) => t.id === pricedNoClients.id);
      const unpricedEntry = res.body.tiers.find((t) => t.id === unpricedWithClient.id);

      expect(pricedEntry.priceIsSet).toBe(true);
      expect(pricedEntry.clientCount).toBe(0);
      expect(pricedEntry.revenue).toBe(0); // priced, but zero clients -> zero revenue

      expect(unpricedEntry.priceIsSet).toBe(false);
      expect(unpricedEntry.price).toBeNull();
      expect(unpricedEntry.activeClientCount).toBe(1);
      expect(unpricedEntry.revenue).toBe(0); // has a client, but unpriced -> zero revenue, not a crash or a guessed price

      // Neither zero-revenue tier should ever be crowned "top", regardless of
      // what unrelated real tiers in the project are currently earning.
      expect(res.body.topTierId).not.toBe(pricedNoClients.id);
      expect(res.body.topTierId).not.toBe(unpricedWithClient.id);
    });
  });

  describe('Journey 6: Phase 2 features', () => {
    it('dashboard stats: seeding N new active clients increases clientCount/activeClientCount by exactly N for their tier', async () => {
      const before = await request(app).get('/api/admin/dashboard/stats').set('Authorization', `Bearer ${admin.token}`);
      const silverBefore = before.body.tiers.find((t) => t.id === tiers.silver.id);

      const created = [];
      for (let i = 0; i < 2; i += 1) {
        const email = `qa.j6silver${i}.${Date.now()}@comartarek.com`;
        const res = await request(app)
          .post('/api/admin/users')
          .set('Authorization', `Bearer ${admin.token}`)
          .send({ email, password: `J6Silver${i}_Qa!2026`, name: `QA J6 Silver ${i}`, role: 'client', tierId: tiers.silver.id });
        created.push(res.body.id);
        cleanup.profileIds.push(res.body.id);
      }

      const after = await request(app).get('/api/admin/dashboard/stats').set('Authorization', `Bearer ${admin.token}`);
      const silverAfter = after.body.tiers.find((t) => t.id === tiers.silver.id);

      expect(silverAfter.clientCount).toBe(silverBefore.clientCount + 2);
      expect(silverAfter.activeClientCount).toBe(silverBefore.activeClientCount + 2);
      expect(after.body.totalClients).toBe(before.body.totalClients + 2);
      expect(after.body.totalActiveClients).toBe(before.body.totalActiveClients + 2);
    });

    // Avatar upload RLS (own path succeeds, other user's path rejected) is
    // covered with real Storage calls in tests/rls.test.js — not duplicated here.
    //
    // Locale switching (unprefixed `en` vs `/ar`-prefixed routes) is a
    // frontend-only concern (next-intl + proxy.ts) — the backend API has no
    // locale-prefixed routes at all. Covered instead by the Playwright e2e
    // specs under frontend/tests/e2e/, cross-referenced in TEST_REPORT.md.
  });
});
