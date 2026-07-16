const ApiError = require('../utils/apiError');

// requireTierFeature('nutrition') — must run after auth.js.
//
// This is the single choke point for tier gating across the whole API.
// It never checks a tier name/key directly — only the data-driven
// feature_flags JSON on the caller's tier — so adding a new tier (e.g.
// "Platinum") never requires touching this file or any route that uses it.
module.exports = function requireTierFeature(flag) {
  return function (req, res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Missing authentication', 'UNAUTHENTICATED'));
    }

    const featureFlags = req.user.tier?.featureFlags || {};

    if (!featureFlags[flag]) {
      return next(new ApiError(403, `Your current tier does not include "${flag}"`, 'TIER_UPGRADE_REQUIRED'));
    }

    next();
  };
};
