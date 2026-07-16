const prisma = require('../src/config/db');
const supabaseAdmin = require('../src/config/supabaseAdmin');
const env = require('../src/config/env');

// Deletes the three `+qa` test accounts and every row created under them, so
// the automated suite (backend/tests/) can run repeatedly against the real
// Supabase project without accumulating garbage. Safe to run before the
// suite (clean slate) and after it (cleanup) — every step is idempotent and
// tolerates "already gone" states.
//
// Deliberately never touches test_client@comartarek.com or its data — that
// account is looked up and created only by seedTestClient.js and is a
// separate, manually-seeded account (see CLAUDE.md §8/§18).

async function findQaProfileIds() {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(`Failed to list auth users: ${error.message}`);

  const emails = [env.TEST_ADMIN_EMAIL, env.TEST_SILVER_EMAIL, env.TEST_GOLD_EMAIL];
  const byEmail = new Map(data.users.map((u) => [u.email, u]));

  return {
    admin: byEmail.get(env.TEST_ADMIN_EMAIL) || null,
    silver: byEmail.get(env.TEST_SILVER_EMAIL) || null,
    gold: byEmail.get(env.TEST_GOLD_EMAIL) || null,
    _sanityCheck: emails,
  };
}

async function safely(label, fn) {
  try {
    await fn();
    console.log(`OK: ${label}`);
  } catch (err) {
    console.warn(`WARN (non-fatal): ${label} failed — ${err.message}`);
  }
}

async function main() {
  const { admin, silver, gold } = await findQaProfileIds();
  const clientIds = [silver, gold].filter(Boolean).map((u) => u.id);
  const adminId = admin?.id;

  // 1. Nutrition plans for the qa clients (cascades meals/items).
  if (clientIds.length) {
    await safely('delete qa clients’ nutrition plans', async () => {
      await prisma.nutritionPlan.deleteMany({ where: { clientId: { in: clientIds } } });
    });
  }

  // 2. Videos uploaded by the qa admin (cascades tier/client assignment rows).
  if (adminId) {
    await safely('delete videos uploaded by qa admin', async () => {
      await prisma.video.deleteMany({ where: { uploadedById: adminId } });
    });
  }

  // 3. Direct client-video assignments left pointing at qa clients (e.g. a
  //    video created by the real admin but assigned to a qa client mid-test).
  if (clientIds.length) {
    await safely('delete leftover video/client assignments for qa clients', async () => {
      await prisma.videoClientAssignment.deleteMany({ where: { clientId: { in: clientIds } } });
    });
  }

  // 4. Food items created by the qa admin. Skipped individually (not as a
  //    batch) so one FK-constrained row (unexpectedly still referenced by a
  //    non-qa nutrition plan) can't block deleting the rest.
  if (adminId) {
    const qaFoods = await prisma.foodItem.findMany({ where: { createdById: adminId }, select: { id: true, name: true } });
    for (const food of qaFoods) {
      await safely(`delete qa food item "${food.name}"`, async () => {
        await prisma.foodAlternative.deleteMany({
          where: { OR: [{ foodItemId: food.id }, { alternativeFoodItemId: food.id }] },
        });
        await prisma.foodItem.delete({ where: { id: food.id } });
      });
    }
  }

  // 5. Any tier(s) created purely for testing extensibility (e.g. "Platinum"),
  //    identified by a dedicated qa key prefix so real tiers are never touched.
  await safely('delete qa-created test tiers', async () => {
    await prisma.tier.deleteMany({ where: { key: { startsWith: 'qa_' } } });
  });

  // 6. Avatar Storage objects written by the qa clients during RLS testing.
  for (const clientId of clientIds) {
    await safely(`delete avatar storage objects for ${clientId}`, async () => {
      const { data: files } = await supabaseAdmin.storage.from('avatars').list(clientId);
      if (files && files.length) {
        await supabaseAdmin.storage.from('avatars').remove(files.map((f) => `${clientId}/${f.name}`));
      }
    });
  }

  // 7. Profiles themselves.
  for (const [label, user] of [['admin', admin], ['silver', silver], ['gold', gold]]) {
    if (!user) continue;
    await safely(`delete qa ${label} profile row`, async () => {
      await prisma.profile.delete({ where: { id: user.id } });
    });
  }

  // 8. Supabase Auth accounts — full hard delete, this is dedicated qa data.
  for (const [label, user] of [['admin', admin], ['silver', silver], ['gold', gold]]) {
    if (!user) continue;
    await safely(`delete qa ${label} auth user (${user.email})`, async () => {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);
      if (error) throw new Error(error.message);
    });
  }

  console.log('\n--- QA teardown complete ---');
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('TEARDOWN TEST USERS FAILED:', err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { main };
