const { createClient } = require('@supabase/supabase-js');
const env = require('../../src/config/env');

// Real Supabase Auth sign-ins (never mocked) — this is what actually proves
// middleware/auth.js's JWKS verification and RLS work end to end, not just
// business logic tested against a stubbed req.user.
const cache = new Map();

async function signIn(email, password) {
  if (cache.has(email)) return cache.get(email);

  const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);

  const result = { client, token: data.session.access_token, userId: data.user.id, email };
  cache.set(email, result);
  return result;
}

const testAdmin = () => signIn(env.TEST_ADMIN_EMAIL, env.TEST_ADMIN_PASSWORD);
const testSilver = () => signIn(env.TEST_SILVER_EMAIL, env.TEST_SILVER_PASSWORD);
const testGold = () => signIn(env.TEST_GOLD_EMAIL, env.TEST_GOLD_PASSWORD);

// A syntactically well-formed but never-issued JWT — exercises the
// "Invalid or expired token" branch of auth.js distinctly from "no token at all".
const BOGUS_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJib2d1cyJ9.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

module.exports = { signIn, testAdmin, testSilver, testGold, BOGUS_TOKEN };
