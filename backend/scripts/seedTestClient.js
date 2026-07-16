const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const BASE = 'http://localhost:4000/api';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function api(token, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch (e) {
    /* no body */
  }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

const TEST_CLIENT_EMAIL = 'test_client@comartarek.com';
// Real password lives in backend/.env (gitignored), never hardcoded here — see .env.example.
const TEST_CLIENT_PASSWORD = process.env.SEED_TEST_CLIENT_PASSWORD;

async function main() {
  // 1. Admin login
  const { data: adminAuth, error: adminErr } = await supabase.auth.signInWithPassword({
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  });
  if (adminErr) throw new Error(`Admin login failed: ${adminErr.message}`);
  const adminToken = adminAuth.session.access_token;
  console.log('Admin login OK:', process.env.SEED_ADMIN_EMAIL);

  // 2. Tiers
  const tiers = await api(adminToken, 'GET', '/admin/tiers');
  const goldTier = tiers.find((t) => t.key === 'gold');
  if (!goldTier) throw new Error('Gold tier not found — run seedTiers.js first');
  console.log('Gold tier:', goldTier.id);

  // 3. Create test client (or reuse if already exists from a prior run)
  let testClient;
  try {
    testClient = await api(adminToken, 'POST', '/admin/users', {
      email: TEST_CLIENT_EMAIL,
      password: TEST_CLIENT_PASSWORD,
      name: 'Test Client',
      role: 'client',
      tierId: goldTier.id,
    });
    console.log('Created test client:', testClient.id);
  } catch (err) {
    console.log('Create test client failed (maybe already exists):', err.message);
    const users = await api(adminToken, 'GET', '/admin/users');
    testClient = users.find((u) => u.email === TEST_CLIENT_EMAIL);
    if (!testClient) throw err;
    console.log('Reusing existing test client:', testClient.id);
  }

  // 4. Food library (create if not already present)
  const existingFoods = await api(adminToken, 'GET', '/admin/foods');
  async function ensureFood(spec) {
    const existing = existingFoods.find((f) => f.name === spec.name);
    if (existing) return existing;
    const created = await api(adminToken, 'POST', '/admin/foods', spec);
    existingFoods.push(created);
    return created;
  }

  const rice = await ensureFood({ name: 'White Rice', servingSizeGrams: 100, calories: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3, category: 'Carbs' });
  const potato = await ensureFood({ name: 'Potato', servingSizeGrams: 100, calories: 87, proteinG: 1.9, carbsG: 20, fatG: 0.1, category: 'Carbs' });
  const sweetPotato = await ensureFood({ name: 'Sweet Potato', servingSizeGrams: 100, calories: 86, proteinG: 1.6, carbsG: 20, fatG: 0.1, category: 'Carbs' });
  const chickenBreast = await ensureFood({ name: 'Chicken Breast', servingSizeGrams: 100, calories: 165, proteinG: 31, carbsG: 0, fatG: 3.6, category: 'Protein' });
  const turkeyBreast = await ensureFood({ name: 'Turkey Breast', servingSizeGrams: 100, calories: 135, proteinG: 30, carbsG: 0, fatG: 1, category: 'Protein' });
  const broccoli = await ensureFood({ name: 'Broccoli', servingSizeGrams: 100, calories: 34, proteinG: 2.8, carbsG: 7, fatG: 0.4, category: 'Vegetable' });
  const spinach = await ensureFood({ name: 'Spinach', servingSizeGrams: 100, calories: 23, proteinG: 2.9, carbsG: 3.6, fatG: 0.4, category: 'Vegetable' });
  console.log('Food library ready:', [rice, potato, sweetPotato, chickenBreast, turkeyBreast, broccoli, spinach].map((f) => f.name).join(', '));

  // 5. Alternatives
  await api(adminToken, 'PATCH', `/admin/foods/${rice.id}/alternatives`, { alternativeFoodItemIds: [potato.id, sweetPotato.id] });
  await api(adminToken, 'PATCH', `/admin/foods/${chickenBreast.id}/alternatives`, { alternativeFoodItemIds: [turkeyBreast.id] });
  await api(adminToken, 'PATCH', `/admin/foods/${broccoli.id}/alternatives`, { alternativeFoodItemIds: [spinach.id] });
  console.log('Alternatives set: Rice<->Potato/SweetPotato, Chicken<->Turkey, Broccoli<->Spinach');

  // 6. Nutrition plan for the test client
  const plan = await api(adminToken, 'POST', '/admin/nutrition-plans', {
    clientId: testClient.id,
    title: 'Test Client — Gold Plan',
    meals: [
      { name: 'Breakfast', order: 0, items: [{ foodItemId: rice.id, grams: 150 }] },
      { name: 'Lunch', order: 1, items: [{ foodItemId: chickenBreast.id, grams: 200 }, { foodItemId: broccoli.id, grams: 100 }] },
    ],
  });
  console.log('Created nutrition plan:', plan.id);

  console.log('\n--- Seed complete ---');
  console.log('Test client email:', TEST_CLIENT_EMAIL);
  console.log('Test client password:', TEST_CLIENT_PASSWORD);
  console.log('Test client id:', testClient.id);
  console.log('Gold tier id:', goldTier.id);
}

main().catch((err) => {
  console.error('SEED FAILED:', err);
  process.exit(1);
});
