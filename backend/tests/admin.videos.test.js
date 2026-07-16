const request = require('supertest');
const app = require('./helpers/app');
const { testAdmin, testGold } = require('./helpers/testAuth');
const { getTiers } = require('./helpers/fixtures');
const prisma = require('../src/config/db');

describe('Admin Videos API', () => {
  let admin;
  let gold;
  let tiers;
  let seededVideoId;

  beforeAll(async () => {
    admin = await testAdmin();
    gold = await testGold();
    tiers = await getTiers();

    // Cloudflare creds are placeholder (see CLAUDE.md §7/§17), so real upload
    // can't create a video row — insert metadata directly via Prisma, same
    // pattern as scripts/seedTestVideos.js, so assignment/gating can still be
    // exercised without real Cloudflare creds.
    const video = await prisma.video.create({
      data: {
        title: 'QA Endpoint Test Video',
        status: 'ready',
        provider: 'cloudflare_stream',
        providerAssetId: `qa-fake-asset-${Date.now()}`,
        uploadedById: admin.userId,
      },
    });
    seededVideoId = video.id;
  });

  afterAll(async () => {
    await prisma.video.deleteMany({ where: { uploadedById: admin.userId } });
  });

  describe('GET /api/admin/videos', () => {
    it('happy path', async () => {
      const res = await request(app).get('/api/admin/videos').set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.some((v) => v.id === seededVideoId)).toBe(true);
    });

    it('401 without a token', async () => {
      const res = await request(app).get('/api/admin/videos');
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).get('/api/admin/videos').set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/admin/videos/direct-upload-url', () => {
    it('documented behavior: 502 CLOUDFLARE_STREAM_ERROR with placeholder creds (not a real signed URL)', async () => {
      const res = await request(app)
        .post('/api/admin/videos/direct-upload-url')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'QA Upload Slot Attempt' });
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('CLOUDFLARE_STREAM_ERROR');
    });

    it('401 without a token', async () => {
      const res = await request(app).post('/api/admin/videos/direct-upload-url').send({ title: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .post('/api/admin/videos/direct-upload-url')
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ title: 'x' });
      expect(res.status).toBe(403);
    });

    it('400 when title is missing', async () => {
      const res = await request(app)
        .post('/api/admin/videos/direct-upload-url')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/admin/videos/:id', () => {
    it('happy path', async () => {
      const res = await request(app)
        .patch(`/api/admin/videos/${seededVideoId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title: 'QA Endpoint Test Video Renamed' });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('QA Endpoint Test Video Renamed');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/videos/${seededVideoId}`).send({ title: 'x' });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/videos/${seededVideoId}`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ title: 'x' });
      expect(res.status).toBe(403);
    });
  });

  describe('PATCH /api/admin/videos/:id/assign', () => {
    it('happy path: assign to gold tier', async () => {
      const res = await request(app)
        .patch(`/api/admin/videos/${seededVideoId}/assign`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ tierIds: [tiers.gold.id] });
      expect(res.status).toBe(200);
      expect(res.body.visibility).toBe('tier');
    });

    it('401 without a token', async () => {
      const res = await request(app).patch(`/api/admin/videos/${seededVideoId}/assign`).send({ tierIds: [] });
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app)
        .patch(`/api/admin/videos/${seededVideoId}/assign`)
        .set('Authorization', `Bearer ${gold.token}`)
        .send({ tierIds: [] });
      expect(res.status).toBe(403);
    });

    it('400 when tierIds is not an array', async () => {
      const res = await request(app)
        .patch(`/api/admin/videos/${seededVideoId}/assign`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ tierIds: 'not-an-array' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('404 for a non-existent video id', async () => {
      const res = await request(app)
        .patch('/api/admin/videos/00000000-0000-0000-0000-000000000000/assign')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ tierIds: [tiers.gold.id] });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/admin/videos/:id', () => {
    it('401 without a token', async () => {
      const res = await request(app).delete(`/api/admin/videos/${seededVideoId}`);
      expect(res.status).toBe(401);
    });

    it('403 with a client token', async () => {
      const res = await request(app).delete(`/api/admin/videos/${seededVideoId}`).set('Authorization', `Bearer ${gold.token}`);
      expect(res.status).toBe(403);
    });

    it('happy path: admin deletes the video', async () => {
      const res = await request(app).delete(`/api/admin/videos/${seededVideoId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(204);
      const gone = await prisma.video.findUnique({ where: { id: seededVideoId } });
      expect(gone).toBeNull();
    });

    it('404 when the video no longer exists', async () => {
      const res = await request(app).delete(`/api/admin/videos/${seededVideoId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(res.status).toBe(404);
    });
  });
});
