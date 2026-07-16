const ApiError = require('../utils/apiError');

// requireRole('admin') — must run after auth.js has populated req.user.
module.exports = function requireRole(role) {
  return function (req, res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Missing authentication', 'UNAUTHENTICATED'));
    }
    if (req.user.role !== role) {
      return next(new ApiError(403, `Requires ${role} role`, 'FORBIDDEN'));
    }
    next();
  };
};
