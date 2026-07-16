const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold, testSilver, signIn } = require('./helpers/testAuth');
const { getTiers } = require('./helpers/fixtures');
const prisma = require('../src/config/db');
const supabaseAdmin = require('../src/config/supabaseAdmin');

describe('Client Videos API', () => {
  let admin;
  let gold;
  let silver;
  let tiers;
  let goldOnlyVideoId;

  // Silver and Gold both have featureFlags.videos = true (see seedTiers.js),
  // so neither can exercise the requireTierFeature('videos') 403 path. A
  // dedicated no-videos tier + throwaway client proves that gate is real and
  // genuinely data-driven, not just untested because no tier happens to lack it.
  let noVideosTier;
  let noVideosClientEmail;
  let noVideosClientId;
  let noVideosAuth;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    silver = await testSilver();
    tiers = await getTiers();

    const video = await prisma.video.create({
      data: {
        title: 'QA Gold-Only Video',
        status: 'ready',
        provider: 'cloudflare_stream',
        providerAssetId: `qa-fake-asset-${Date.now()}`,
        uploadedById: admin.userId,
      },
    });
    goldOnlyVideoId = video.id;
    await request(app)
      .patch(`/api/admin/videos/${goldOnlyVideoId}/assign`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ tierIds: [tiers.gold.id] });

    noVideosTier = await prisma.tier.create({
      data: { key: 'qa_no_videos_tier', name: 'QA No-Videos Tier', featureFlags: { videos: false, nutrition: false } },
    });
    noVideosClientEmail = `qa.novideos.${Date.now()}@comartarek.com`;
    const { data: authData, error } = await supabaseAdmin.auth.admin.createUser({
      email: noVideosClientEmail,
      password: 'NoVideos_Qa!2026',
      email_confirm: true,
    });
    if (error) throw error;
    noVideosClientId = authData.user.id;
    await prisma.profile.create({
      data: { id: noVideosClientId, role: 'client', tierId: noVideosTier.id, name: 'QA No Videos Client' },
    });
    noVideosAuth = await signIn(noVideosClientEmail, 'NoVideos_Qa!2026');
  });

  afterAll(async () => {
    await prisma.video.deleteMany({ where: { uploadedById: admin.userId } });
    await prisma.profile.delete({ where: { id: noVideosClientId } }).catch(() => {});
    await supabaseAdmin.auth.admin.deleteUser(noVideosClientId).catch(() => {});
    await prisma.tier.delete({ where: { id: noVideosTier.id } }).catch(() => {});
  });

  describe('GET /api/client/videos', () => {
    it('happy path: gold client sees the gold-only video', async () => {
      const res = await request(app).get('/api/client/videos').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(200);
      expect(res.body.some((v) => v.id === goldOnlyVideoId)).toBe(true);
    });

    it('happy path: silver client does NOT see the gold-only video', async () => {
      const res = await request(app).get('/api/client/videos').set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(200);
      expect(res.body.some((v) => v.id === goldOnlyVideoId)).toBe(false);
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/client/videos');
      expect(res.status).toBe(401);
    });

    it('403 TIER_UPGRADE_REQUIRED for a tier with featureFlags.videos = false', async () => {
      const res = await request(app).get('/api/client/videos').set('Authorization', `Bearer ${noVideosAuth.token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });
  });

  describe('GET /api/client/videos/:id/play', () => {
    it('401 without a token', async () => {
      const res = await request(app).get(`/api/client/videos/${goldOnlyVideoId}/play`);
      expect(res.status).toBe(401);
    });

    it('403 TIER_UPGRADE_REQUIRED for a tier with featureFlags.videos = false', async () => {
      const res = await request(app)
        .get(`/api/client/videos/${goldOnlyVideoId}/play`)
        .set('Authorization', `Bearer ${noVideosAuth.token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('TIER_UPGRADE_REQUIRED');
    });

    it('404 when a tier-eligible client requests a video not assigned to them (not 403 — avoids leaking video existence)', async () => {
      const res = await request(app)
        .get(`/api/client/videos/${goldOnlyVideoId}/play`)
        .set('Authorization', `Bearer ${silver.token}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('documented behavior: gold client (correctly authorized) still gets a clean 502 CLOUDFLARE_STREAM_ERROR because creds are placeholder', async () => {
      const res = await request(app)
        .get(`/api/client/videos/${goldOnlyVideoId}/play`)
        .set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('CLOUDFLARE_STREAM_ERROR');
    });
  });
});
