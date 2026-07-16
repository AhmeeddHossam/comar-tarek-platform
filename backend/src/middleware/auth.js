const { jwtVerify, createRemoteJWKSet } = require('jose');
const env = require('../config/env');
const prisma = require('../config/db');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

// This project uses Supabase's asymmetric JWT signing keys (ECC P-256), not
// the legacy shared HS256 secret, so tokens are verified against Supabase's
// published JWKS rather than a static secret. `createRemoteJWKSet` caches
// the key set and transparently picks up key rotation (current + standby
// keys) with no code changes needed on our side.
const JWKS = createRemoteJWKSet(new URL('/auth/v1/.well-known/jwks.json', env.SUPABASE_URL));

module.exports = asyncHandler(async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    throw new ApiError(401, 'Missing bearer token', 'UNAUTHENTICATED');
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(token, JWKS, {
      issuer: `${env.SUPABASE_URL}/auth/v1`,
    }));
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired token', 'UNAUTHENTICATED');
  }

  const profile = await prisma.profile.findUnique({
    where: { id: payload.sub },
    include: { tier: true },
  });

  if (!profile || !profile.isActive) {
    throw new ApiError(401, 'Account not found or deactivated', 'UNAUTHENTICATED');
  }

  req.user = {
    id: profile.id,
    role: profile.role,
    name: profile.name,
    avatarUrl: profile.avatarUrl,
    tier: profile.tier,
  };

  next();
});
