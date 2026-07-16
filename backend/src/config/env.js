require('dotenv').config();
const { z } = require('zod');

const schema = z.object({
  PORT: z.string().default('4000'),
  NODE_ENV: z.string().default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z.string(),
  DIRECT_URL: z.string(),
  SUPABASE_URL: z.string(),
  SUPABASE_ANON_KEY: z.string(),
  SUPABASE_SERVICE_ROLE_KEY: z.string(),
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_STREAM_API_TOKEN: z.string().optional(),
  CLOUDFLARE_STREAM_SIGNING_KEY_ID: z.string().optional(),
  CLOUDFLARE_STREAM_SIGNING_KEY_PEM: z.string().optional(),
  CLOUDFLARE_STREAM_WEBHOOK_SECRET: z.string().optional(),
  SEED_ADMIN_EMAIL: z.string().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),
  SEED_ADMIN_NAME: z.string().optional(),

  // Dedicated QA test accounts (backend/scripts/seedTestUsers.js), entirely
  // separate from the manually-seeded test_client@comartarek.com account —
  // see CLAUDE.md §18/§20. Defaulted so the automated test suite can run
  // without requiring manual .env edits; override in .env for a real project.
  TEST_ADMIN_EMAIL: z.string().default('test.admin+qa@comartarek.com'),
  TEST_ADMIN_PASSWORD: z.string().default('TestAdmin_Qa!2026'),
  TEST_SILVER_EMAIL: z.string().default('test.silver+qa@comartarek.com'),
  TEST_SILVER_PASSWORD: z.string().default('TestSilver_Qa!2026'),
  TEST_GOLD_EMAIL: z.string().default('test.gold+qa@comartarek.com'),
  TEST_GOLD_PASSWORD: z.string().default('TestGold_Qa!2026'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

module.exports = parsed.data;
