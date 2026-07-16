const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, testSilver } = require('./helpers/testAuth');
const prisma = require('../src/config/db');

describe('Client Workout API', () => {
  let admin;
  let gold;
  let silver;
  let videoId;
  let exerciseIdWithVideo;
  let benchExerciseId;
  let squatExerciseId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    silver = await testSilver();

    const video = await prisma.video.create({
      data: { title: 'QA Client Workout Video', status: 'ready', providerAssetId: `qa-client-workout-${Date.now()}`, uploadedById: admin.userId },
    });
    videoId = video.id;

    const planRes = await request(app)
      .post('/api/admin/programs')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        clientId: gold.userId,
        title: 'QA Client Workout Test Program',
        exercises: [
          { weekNumber: 1, dayLabel: 'Day 1', name: 'Bench Press', videoId, sets: 3, reps: '8-10', targetWeightKg: 40, order: 0 },
          { weekNumber: 1, dayLabel: 'Day 1', name: 'Squat', sets: 3, reps: '8-10', targetWeightKg: 50, order: 1 },
        ],
      });
    exerciseIdWithVideo = planRes.body.exercises.find((e) => e.name === 'Bench Press').id;
    benchExerciseId = exerciseIdWithVideo;
    squatExerciseId = planRes.body.exercises.find((e) => e.name === 'Squat').id;
  });

  afterAll(async () => {
    await prisma.program.deleteMany({ where: { clientId: gold.userId } });
    await prisma.video.deleteMany({ where: { uploadedById: admin.userId } });
  });

  describe('GET /api/client/workout/my-program', () => {
    it('happy path: returns weeks grouped by day, with video info and lastLoggedAt', async () => {
      const res = await request(app).get('/api/client/workout/my-program').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(200);
      expect(res.body.weeks).toHaveLength(1);
      const day = res.body.weeks[0].days[0];
      expect(day.dayLabel).toBe('Day 1');
      expect(day.lastLoggedAt).toBeNull();
      expect(day.exercises).toHaveLength(2);
      const bench = day.exercises.find((e) => e.name === 'Bench Press');
      expect(bench.video).toEqual({ id: videoId, title: 'QA Client Workout Video' });
      const squat = day.exercises.find((e) => e.name === 'Squat');
      expect(squat.video).toBeNull();
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/client/workout/my-program');
      expect(res.status).toBe(401);
    });

    it('403 TIER_UPGRADE_REQUIRED for Silver (workoutProgram:false)', async () => {
      const res = await request(app).get('/api/client/workout/my-program').set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });

    it('404 for a Gold-tier-eligible client with no active program', async () => {
      // admin's own token is Gold-tier-agnostic (admin has no tier at all,
      // so admin hitting this route is blocked by the tier gate itself,
      // not usable for this case) — reuse silver is wrong-tier already
      // covered above. This case (no active program) is covered by the
      // dedicated program create/delete round trip below instead.
      await request(app).delete(`/api/admin/programs/${(await prisma.program.findFirst({ where: { clientId: gold.userId, isActive: true } })).id}`)
        .set('Authorization', `Bearer ${admin.token}`);

      const res = await request(app).get('/api/client/workout/my-program').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');

      // Re-activate for subsequent tests.
      await prisma.program.updateMany({ where: { clientId: gold.userId }, data: { isActive: true } });
    });
  });

  describe('POST /api/client/workout/my-program/log', () => {
    afterEach(async () => {
      await prisma.workoutLog.deleteMany({ where: { clientId: gold.userId } });
    });

    it('happy path: logs a completed workout session', async () => {
      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({
          weekNumber: 1,
          dayLabel: 'Day 1',
          completedData: [
            { exerciseId: benchExerciseId, setsCompleted: 3, repsCompleted: '8,9,10', weightKg: 42.5 },
            { exerciseId: squatExerciseId, setsCompleted: 3, repsCompleted: '8,8,10', weightKg: 50 },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.weekNumber).toBe(1);
      expect(res.body.dayLabel).toBe('Day 1');
      expect(res.body.completedData).toHaveLength(2);

      const myProgram = await request(app).get('/api/client/workout/my-program').set('Authorization', `Bearer ${gold.token}`);
      expect(myProgram.body.weeks[0].days[0].lastLoggedAt).not.toBeNull();
    });

    it('401 without a token', async () => {
      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .send({ weekNumber: 1, dayLabel: 'Day 1', completedData: [] });
      expect(res.status).toBe(401);
    });

    it('403 TIER_UPGRADE_REQUIRED for Silver', async () => {
      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .set('Authorization', `Bearer ${silver.token}`)
        .send({ weekNumber: 1, dayLabel: 'Day 1', completedData: [] });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });

    it('400 when completedData is missing/empty', async () => {
      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ weekNumber: 1, dayLabel: 'Day 1', completedData: [] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when weekNumber/dayLabel do not match any real day in the active program', async () => {
      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ weekNumber: 99, dayLabel: 'Nonexistent Day', completedData: [{ exerciseId: benchExerciseId, setsCompleted: 3, repsCompleted: '8', weightKg: 40 }] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('400 when an exerciseId does not belong to that week/day (never trusts a client-supplied id)', async () => {
      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({
          weekNumber: 1,
          dayLabel: 'Day 1',
          completedData: [{ exerciseId: '00000000-0000-0000-0000-000000000000', setsCompleted: 3, repsCompleted: '8', weightKg: 40 }],
        });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('404 when the client has no active program at all', async () => {
      await prisma.program.updateMany({ where: { clientId: gold.userId }, data: { isActive: false } });

      const res = await request(app)
        .post('/api/client/workout/my-program/log')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ weekNumber: 1, dayLabel: 'Day 1', completedData: [{ exerciseId: benchExerciseId, setsCompleted: 3, repsCompleted: '8', weightKg: 40 }] });
      expect(res.status).toBe(404);

      await prisma.program.updateMany({ where: { clientId: gold.userId }, data: { isActive: true } });
    });
  });
});
