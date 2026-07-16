const prisma = require('../src/config/db');
const supabaseAdmin = require('../src/config/supabaseAdmin');
const env = require('../src/config/env');

// Idempotent, mirrors seedAdmin.js's pattern (talks to Supabase Auth + Prisma
// directly, no HTTP round-trip needed). Creates three DEDICATED test accounts
// for the automated test suite — entirely separate from
// test_client@comartarek.com, which is a real, manually-seeded account used
// for Playwright/manual verification in past sessions (see CLAUDE.md §8/§18)
// and must never be touched by this suite's setup/teardown.
async function ensureAuthUser(email, password) {
  const { data: existingList } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  let authUser = existingList.users.find((u) => u.email === email);

  if (!authUser) {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw new Error(`Failed to create auth user ${email}: ${error.message}`);
    authUser = data.user;
    console.log(`Created Supabase auth user: ${email}`);
  } else {
    console.log(`Reusing existing Supabase auth user: ${email}`);
  }

  return authUser;
}

async function main() {
  const silverTier = await prisma.tier.findUnique({ where: { key: 'silver' } });
  const goldTier = await prisma.tier.findUnique({ where: { key: 'gold' } });
  if (!silverTier || !goldTier) {
    throw new Error('Silver/Gold tiers not found — run `node scripts/seedTiers.js` first');
  }

  const adminAuth = await ensureAuthUser(env.TEST_ADMIN_EMAIL, env.TEST_ADMIN_PASSWORD);
  const silverAuth = await ensureAuthUser(env.TEST_SILVER_EMAIL, env.TEST_SILVER_PASSWORD);
  const goldAuth = await ensureAuthUser(env.TEST_GOLD_EMAIL, env.TEST_GOLD_PASSWORD);

  const adminProfile = await prisma.profile.upsert({
    where: { id: adminAuth.id },
    update: { role: 'admin', name: 'QA Test Admin', isActive: true },
    create: { id: adminAuth.id, role: 'admin', name: 'QA Test Admin', isActive: true },
  });

  const silverProfile = await prisma.profile.upsert({
    where: { id: silverAuth.id },
    update: { role: 'client', tierId: silverTier.id, name: 'QA Test Silver Client', isActive: true },
    create: { id: silverAuth.id, role: 'client', tierId: silverTier.id, name: 'QA Test Silver Client', isActive: true },
  });

  const goldProfile = await prisma.profile.upsert({
    where: { id: goldAuth.id },
    update: { role: 'client', tierId: goldTier.id, name: 'QA Test Gold Client', isActive: true },
    create: { id: goldAuth.id, role: 'client', tierId: goldTier.id, name: 'QA Test Gold Client', isActive: true },
  });

  console.log('\n--- QA test users ready ---');
  console.log('Admin :', env.TEST_ADMIN_EMAIL, adminProfile.id);
  console.log('Silver:', env.TEST_SILVER_EMAIL, silverProfile.id);
  console.log('Gold  :', env.TEST_GOLD_EMAIL, goldProfile.id);

  return { adminProfile, silverProfile, goldProfile };
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('SEED TEST USERS FAILED:', err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { main };
