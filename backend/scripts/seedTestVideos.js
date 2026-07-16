// Cloudflare Stream credentials are still placeholders (see CLAUDE.md), so
// the real POST /api/admin/videos/direct-upload-url flow 502s by design.
// This script inserts video METADATA directly via Prisma as a documented,
// one-off exception to unblock testing the rest of the pipeline — but the
// actual ASSIGNMENT (the part that matters for tier/client-gating tests)
// goes through the real admin API, not a direct DB write.
const { createClient } = require('@supabase/supabase-js');
const prisma = require('../src/config/db');
require('dotenv').config();

const BASE = 'http://localhost:4000/api';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function api(token, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

async function main() {
  const { data: adminAuth, error } = await supabase.auth.signInWithPassword({
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  });
  if (error) throw new Error(`Admin login failed: ${error.message}`);
  const adminToken = adminAuth.session.access_token;

  const tiers = await api(adminToken, 'GET', '/admin/tiers');
  const goldTier = tiers.find((t) => t.key === 'gold');

  const users = await api(adminToken, 'GET', '/admin/users');
  const testClient = users.find((u) => u.email === 'test_client@comartarek.com');
  if (!testClient) throw new Error('Test client not found — run seed-test-data.js first');

  const video1 = await prisma.video.create({
    data: {
      title: 'Full Body Warm-Up',
      description: 'A 10-minute warm-up routine before any session.',
      category: 'Warm-Up',
      provider: 'cloudflare_stream',
      providerAssetId: 'seed-placeholder-1',
      status: 'ready',
      durationSeconds: 600,
    },
  });
  const video2 = await prisma.video.create({
    data: {
      title: 'Upper Body Strength — Form Breakdown',
      description: 'Bench press, row, and overhead press technique.',
      category: 'Upper Body',
      provider: 'cloudflare_stream',
      providerAssetId: 'seed-placeholder-2',
      status: 'ready',
      durationSeconds: 900,
    },
  });
  console.log('Created video rows:', video1.id, video2.id);

  // Real assignment through the actual admin API.
  await api(adminToken, 'PATCH', `/admin/videos/${video1.id}/assign`, { tierIds: [goldTier.id], clientIds: [] });
  await api(adminToken, 'PATCH', `/admin/videos/${video2.id}/assign`, { tierIds: [], clientIds: [testClient.id] });
  console.log(`Assigned "${video1.title}" -> Gold tier`);
  console.log(`Assigned "${video2.title}" -> test client directly`);
}

main()
  .catch((err) => {
    console.error('SEED VIDEOS FAILED:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
