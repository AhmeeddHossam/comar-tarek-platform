const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const list = asyncHandler(async (req, res) => {
  const tiers = await prisma.tier.findMany({ orderBy: { sortOrder: 'asc' } });
  res.json(tiers);
});

// price is intentionally left unset (null) here — the trainer fills it in
// later via PATCH /api/admin/tiers/:id once pricing is decided.
const create = asyncHandler(async (req, res) => {
  const { key, name, description, featureFlags, sortOrder, price } = req.body;

  if (typeof key !== 'string' || !key.trim()) {
    throw new ApiError(400, 'key must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (typeof name !== 'string' || !name.trim()) {
    throw new ApiError(400, 'name must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (featureFlags !== undefined && (typeof featureFlags !== 'object' || featureFlags === null || Array.isArray(featureFlags))) {
    throw new ApiError(400, 'featureFlags must be an object', 'VALIDATION_ERROR');
  }

  const tier = await prisma.tier.create({
    data: { key, name, description, featureFlags: featureFlags || {}, sortOrder: sortOrder ?? 0, price },
  });
  res.status(201).json(tier);
});

const update = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description, featureFlags, sortOrder, isActive, price } = req.body;

  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    throw new ApiError(400, 'name must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (featureFlags !== undefined && (typeof featureFlags !== 'object' || featureFlags === null || Array.isArray(featureFlags))) {
    throw new ApiError(400, 'featureFlags must be an object', 'VALIDATION_ERROR');
  }

  const tier = await prisma.tier.update({
    where: { id },
    data: { name, description, featureFlags, sortOrder, isActive, price },
  });
  res.json(tier);
});

module.exports = { list, create, update };
