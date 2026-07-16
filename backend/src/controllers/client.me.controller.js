const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

function serializeProfile(profile) {
  return {
    id: profile.id,
    role: profile.role,
    name: profile.name,
    avatarUrl: profile.avatarUrl,
    tier: profile.tier
      ? {
          id: profile.tier.id,
          key: profile.tier.key,
          name: profile.tier.name,
          featureFlags: profile.tier.featureFlags,
        }
      : null,
  };
}

// Returns the caller's own profile + tier feature flags. Both the web app
// and the Flutter app use this single response to decide which nav
// items/screens to show (Nutrition tab only if featureFlags.nutrition, etc).
const me = asyncHandler(async (req, res) => {
  res.json(serializeProfile(req.user));
});

// Updates only the caller's own profile — req.user.id comes from the
// verified JWT, never a client-supplied id, so a client can never edit
// anyone else's name/avatar.
const update = asyncHandler(async (req, res) => {
  const { name, avatarUrl } = req.body;
  const data = {};

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      throw new ApiError(400, 'name must be a non-empty string', 'VALIDATION_ERROR');
    }
    data.name = name.trim();
  }

  if (avatarUrl !== undefined) {
    if (avatarUrl !== null && typeof avatarUrl !== 'string') {
      throw new ApiError(400, 'avatarUrl must be a string or null', 'VALIDATION_ERROR');
    }
    data.avatarUrl = avatarUrl;
  }

  const profile = await prisma.profile.update({
    where: { id: req.user.id },
    data,
    include: { tier: true },
  });

  res.json(serializeProfile(profile));
});

module.exports = { me, update };
