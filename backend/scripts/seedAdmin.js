const prisma = require('../src/config/db');
const supabaseAdmin = require('../src/config/supabaseAdmin');
const env = require('../src/config/env');

// Idempotent: safe to re-run. Creates (or reuses) the first admin account
// from env vars — there is deliberately no HTTP endpoint that can do this.
async function main() {
  if (!env.SEED_ADMIN_EMAIL || !env.SEED_ADMIN_PASSWORD) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set to seed the admin account');
  }

  const { data: existingList } = await supabaseAdmin.auth.admin.listUsers();
  let authUser = existingList.users.find((u) => u.email === env.SEED_ADMIN_EMAIL);

  if (!authUser) {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    authUser = data.user;
    console.log(`Created Supabase auth user for admin: ${env.SEED_ADMIN_EMAIL}`);
  } else {
    console.log(`Reusing existing Supabase auth user for admin: ${env.SEED_ADMIN_EMAIL}`);
  }

  await prisma.profile.upsert({
    where: { id: authUser.id },
    update: { role: 'admin', name: env.SEED_ADMIN_NAME, isActive: true },
    create: { id: authUser.id, role: 'admin', name: env.SEED_ADMIN_NAME, isActive: true },
  });

  console.log('Admin profile ready.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
