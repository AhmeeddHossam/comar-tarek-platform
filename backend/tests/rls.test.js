// Second-layer defense-in-depth checks: these queries go DIRECTLY against
// Supabase (PostgREST + Storage), using each test user's own real JWT, and
// deliberately bypass Express entirely. The point is to prove Postgres RLS
// enforces the same rules even if a bug in Express middleware didn't — see
// CLAUDE.md §5/§14/PLAN_WEBSITE.md.
const { testAdmin, testGold, testSilver } = require('./helpers/testAuth');
const { getTiers } = require('./helpers/fixtures');
const prisma = require('../src/config/db');
const request = require('supertest');
const app = require('./helpers/app');
const { randomUUID } = require('crypto');

describe('Row Level Security (direct Supabase access, no Express)', () => {
  let admin;
  let gold;
  let silver;
  let tiers;
  let goldPlanId;
  let goldOnlyVideoId;
  let goldProgramId;
  let goldExerciseId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    silver = await testSilver();
    tiers = await getTiers();

    const food = await prisma.foodItem.create({
      data: { name: 'QA RLS Food', servingSizeGrams: 100, calories: 100, proteinG: 5, carbsG: 5, fatG: 5, createdById: admin.userId },
    });
    const planRes = await request(app)
      .post('/api/admin/nutrition-plans')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ clientId: gold.userId, title: 'QA RLS Test Plan', meals: [{ name: 'Meal', items: [{ foodItemId: food.id, grams: 100 }] }] });
    goldPlanId = planRes.body.id;

    const video = await prisma.video.create({
      data: { title: 'QA RLS Gold Video', status: 'ready', providerAssetId: `qa-rls-${Date.now()}`, uploadedById: admin.userId },
    });
    goldOnlyVideoId = video.id;
    await request(app)
      .patch(`/api/admin/videos/${goldOnlyVideoId}/assign`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ tierIds: [tiers.gold.id] });

    const programRes = await request(app)
      .post('/api/admin/programs')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ clientId: gold.userId, title: 'QA RLS Test Program', exercises: [{ weekNumber: 1, dayLabel: 'Day 1', name: 'Bench Press', sets: 3, reps: '8-10' }] });
    goldProgramId = programRes.body.id;
    goldExerciseId = programRes.body.exercises[0].id;
  });

  afterAll(async () => {
    await prisma.nutritionPlan.deleteMany({ where: { clientId: gold.userId } });
    await prisma.video.deleteMany({ where: { uploadedById: admin.userId } });
    await prisma.foodItem.deleteMany({ where: { createdById: admin.userId } });
    await prisma.program.deleteMany({ where: { clientId: gold.userId } });
    await prisma.progressLog.deleteMany({ where: { clientId: { in: [gold.userId, silver.userId] } } });
  });

  describe('profiles', () => {
    it("a client reading another client's profile row directly gets zero rows, not an error", async () => {
      const { data, error } = await silver.client.from('profiles').select('*').eq('id', gold.userId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('a client CAN read their own profile row directly', async () => {
      const { data, error } = await gold.client.from('profiles').select('*').eq('id', gold.userId);
      expect(error).toBeNull();
      expect(data.length).toBe(1);
    });

    it('a client cannot write to their own profile row directly (no owner-write policy — writes only happen via the backend/Prisma path)', async () => {
      const { data, error } = await gold.client.from('profiles').update({ name: 'RLS Hacked Name' }).eq('id', gold.userId).select();
      // Postgres RLS with no matching UPDATE policy filters the row out of
      // the update rather than raising — either shape (error, or a
      // successful no-op with zero rows touched) proves the write didn't land.
      if (error) {
        expect(error).toBeTruthy();
      } else {
        expect(data).toEqual([]);
      }
      const stillOriginal = await prisma.profile.findUnique({ where: { id: gold.userId } });
      expect(stillOriginal.name).not.toBe('RLS Hacked Name');
    });

    it('a client cannot write to another profile row (role escalation attempt)', async () => {
      const { data, error } = await silver.client.from('profiles').update({ role: 'admin' }).eq('id', gold.userId).select();
      if (error) {
        expect(error).toBeTruthy();
      } else {
        expect(data).toEqual([]);
      }
      const stillClient = await prisma.profile.findUnique({ where: { id: gold.userId } });
      expect(stillClient.role).toBe('client');
    });
  });

  describe('tiers (client write attempt)', () => {
    it('a client cannot insert a new tier directly (admin-only write policy)', async () => {
      const { error } = await gold.client.from('tiers').insert({ key: 'qa_rls_hack_tier', name: 'Hacked Tier', feature_flags: {} });
      expect(error).toBeTruthy();
      const found = await prisma.tier.findUnique({ where: { key: 'qa_rls_hack_tier' } });
      expect(found).toBeNull();
    });
  });

  describe('nutrition_plans / meals / items', () => {
    it("a client reading another client's nutrition_plans directly gets zero rows", async () => {
      const { data, error } = await silver.client.from('nutrition_plans').select('*').eq('client_id', gold.userId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('a client CAN read their own nutrition_plans directly', async () => {
      const { data, error } = await gold.client.from('nutrition_plans').select('*').eq('id', goldPlanId);
      expect(error).toBeNull();
      expect(data.length).toBe(1);
    });

    it("a client reading another client's nutrition_plan_items directly gets zero rows", async () => {
      const { data, error } = await silver.client
        .from('nutrition_plan_items')
        .select('*, nutrition_plan_meals!inner(plan_id)')
        .eq('nutrition_plan_meals.plan_id', goldPlanId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });
  });

  describe('videos', () => {
    it('a client not assigned a tier/client video gets zero rows reading it directly (not an error)', async () => {
      const { data, error } = await silver.client.from('videos').select('*').eq('id', goldOnlyVideoId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('the assigned tier can read the video directly', async () => {
      const { data, error } = await gold.client.from('videos').select('*').eq('id', goldOnlyVideoId);
      expect(error).toBeNull();
      expect(data.length).toBe(1);
    });

    it('a client cannot insert a video_tier_assignment directly (admin-only)', async () => {
      const { error } = await silver.client
        .from('video_tier_assignments')
        .insert({ video_id: goldOnlyVideoId, tier_id: tiers.silver.id });
      expect(error).toBeTruthy();
    });
  });

  describe('programs / program_exercises / workout_logs', () => {
    it("a client reading another client's programs directly gets zero rows", async () => {
      const { data, error } = await silver.client.from('programs').select('*').eq('client_id', gold.userId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('a client CAN read their own programs directly', async () => {
      const { data, error } = await gold.client.from('programs').select('*').eq('id', goldProgramId);
      expect(error).toBeNull();
      expect(data.length).toBe(1);
    });

    it("a client reading another client's program_exercises directly gets zero rows", async () => {
      const { data, error } = await silver.client
        .from('program_exercises')
        .select('*')
        .eq('program_id', goldProgramId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('a client CAN read their own program_exercises directly', async () => {
      const { data, error } = await gold.client.from('program_exercises').select('*').eq('program_id', goldProgramId);
      expect(error).toBeNull();
      expect(data.length).toBe(1);
    });

    it('a client can insert their own workout_logs row directly (insert-own policy)', async () => {
      const { error } = await gold.client.from('workout_logs').insert({
        id: randomUUID(),
        client_id: gold.userId,
        program_id: goldProgramId,
        week_number: 1,
        day_label: 'Day 1',
        completed_data: [{ exerciseId: goldExerciseId, setsCompleted: 3, repsCompleted: '8', weightKg: 40 }],
      });
      expect(error).toBeNull();
      await prisma.workoutLog.deleteMany({ where: { clientId: gold.userId } });
    });

    it("a client cannot insert a workout_logs row for another client (client_id spoofing)", async () => {
      const { error } = await silver.client.from('workout_logs').insert({
        id: randomUUID(),
        client_id: gold.userId,
        program_id: goldProgramId,
        week_number: 1,
        day_label: 'Day 1',
        completed_data: [],
      });
      expect(error).toBeTruthy();
    });

    it("a client reading another client's workout_logs directly gets zero rows", async () => {
      await prisma.workoutLog.create({
        data: { clientId: gold.userId, programId: goldProgramId, weekNumber: 1, dayLabel: 'Day 1', completedData: [] },
      });
      const { data, error } = await silver.client.from('workout_logs').select('*').eq('client_id', gold.userId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
      await prisma.workoutLog.deleteMany({ where: { clientId: gold.userId } });
    });
  });

  describe('progress_logs', () => {
    afterEach(async () => {
      await prisma.progressLog.deleteMany({ where: { clientId: { in: [gold.userId, silver.userId] } } });
    });

    it('a client can insert their own progress_logs row directly', async () => {
      const { error } = await gold.client
        .from('progress_logs')
        .insert({ id: randomUUID(), client_id: gold.userId, weight_kg: 80 });
      expect(error).toBeNull();
    });

    it("a client cannot insert a progress_logs row for another client (client_id spoofing)", async () => {
      const { error } = await silver.client
        .from('progress_logs')
        .insert({ id: randomUUID(), client_id: gold.userId, weight_kg: 80 });
      expect(error).toBeTruthy();
    });

    it("a client reading another client's progress_logs directly gets zero rows", async () => {
      const created = await prisma.progressLog.create({ data: { clientId: gold.userId, weightKg: 80 } });
      const { data, error } = await silver.client.from('progress_logs').select('*').eq('id', created.id);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('a client CAN read and delete their own progress_logs row directly', async () => {
      const { data: inserted, error: insertErr } = await gold.client
        .from('progress_logs')
        .insert({ id: randomUUID(), client_id: gold.userId, weight_kg: 80 })
        .select();
      expect(insertErr).toBeNull();
      const rowId = inserted[0].id;

      const { data: selected } = await gold.client.from('progress_logs').select('*').eq('id', rowId);
      expect(selected.length).toBe(1);

      const { error: deleteErr } = await gold.client.from('progress_logs').delete().eq('id', rowId);
      expect(deleteErr).toBeNull();
      const gone = await prisma.progressLog.findUnique({ where: { id: rowId } });
      expect(gone).toBeNull();
    });

    it("a client cannot delete another client's progress_logs row", async () => {
      const created = await prisma.progressLog.create({ data: { clientId: gold.userId, weightKg: 80 } });
      const { error, data } = await silver.client.from('progress_logs').delete().eq('id', created.id).select();
      if (error) {
        expect(error).toBeTruthy();
      } else {
        expect(data).toEqual([]);
      }
      const stillThere = await prisma.progressLog.findUnique({ where: { id: created.id } });
      expect(stillThere).not.toBeNull();
    });
  });

  describe('progress-photos Storage RLS (private bucket)', () => {
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    afterEach(async () => {
      await gold.client.storage.from('progress-photos').remove([`${gold.userId}/rls-test.png`]);
    });

    it('a client CAN upload to their own progress-photos path', async () => {
      const { error } = await gold.client.storage
        .from('progress-photos')
        .upload(`${gold.userId}/rls-test.png`, tinyPng, { contentType: 'image/png', upsert: true });
      expect(error).toBeNull();
    });

    it("a client CANNOT upload to another user's progress-photos path", async () => {
      const { error } = await gold.client.storage
        .from('progress-photos')
        .upload(`${silver.userId}/hack.png`, tinyPng, { contentType: 'image/png', upsert: true });
      expect(error).toBeTruthy();
    });

    it('the bucket is genuinely private: a raw public URL 400s even for the owner', async () => {
      await gold.client.storage
        .from('progress-photos')
        .upload(`${gold.userId}/rls-test.png`, tinyPng, { contentType: 'image/png', upsert: true });
      const { data } = gold.client.storage.from('progress-photos').getPublicUrl(`${gold.userId}/rls-test.png`);
      const res = await fetch(data.publicUrl);
      expect(res.status).toBe(400);
    });

    it('owner signed URL works; a different client cannot even generate one', async () => {
      await gold.client.storage
        .from('progress-photos')
        .upload(`${gold.userId}/rls-test.png`, tinyPng, { contentType: 'image/png', upsert: true });

      const { data: signed, error: signedErr } = await gold.client.storage
        .from('progress-photos')
        .createSignedUrl(`${gold.userId}/rls-test.png`, 60);
      expect(signedErr).toBeNull();
      const fetched = await fetch(signed.signedUrl);
      expect(fetched.status).toBe(200);

      const { error: otherErr } = await silver.client.storage
        .from('progress-photos')
        .createSignedUrl(`${gold.userId}/rls-test.png`, 60);
      expect(otherErr).toBeTruthy();
    });
  });

  describe('Avatar Storage RLS', () => {
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    afterEach(async () => {
      await gold.client.storage.from('avatars').remove([`${gold.userId}/rls-test-avatar.png`]);
    });

    it('a client CAN upload to their own avatar path', async () => {
      const { error } = await gold.client.storage
        .from('avatars')
        .upload(`${gold.userId}/rls-test-avatar.png`, tinyPng, { contentType: 'image/png', upsert: true });
      expect(error).toBeNull();
    });

    it("a client CANNOT upload to another user's avatar path, even with a valid session", async () => {
      const { error } = await gold.client.storage
        .from('avatars')
        .upload(`${silver.userId}/hack.png`, tinyPng, { contentType: 'image/png', upsert: true });
      expect(error).toBeTruthy();

      const { data: silverFiles } = await silver.client.storage.from('avatars').list(silver.userId);
      expect((silverFiles || []).some((f) => f.name === 'hack.png')).toBe(false);
    });
  });
});
