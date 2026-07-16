const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

// Not tier-gated (see client.routes.js) — every client benefits from
// progress tracking regardless of tier, and it's fully self-scoped to
// req.user.id, so there's nothing to gate.
const list = asyncHandler(async (req, res) => {
  const logs = await prisma.progressLog.findMany({
    where: { clientId: req.user.id },
    orderBy: { loggedAt: 'desc' },
  });
  res.json(logs);
});

// body: { loggedAt?, weightKg?, measurements?, photoUrl?, note? }
// measurements shape (not DB-enforced): { waistCm?, chestCm?, armsCm?, thighsCm?, hipsCm? }
// photoUrl is a bucket-relative path in the private `progress-photos`
// bucket, not a public URL (unlike profiles.avatar_url) — the browser
// uploads directly there first, then passes the resulting path here.
const create = asyncHandler(async (req, res) => {
  const { loggedAt, weightKg, measurements, photoUrl, note } = req.body;

  if (weightKg === undefined && !measurements && !photoUrl) {
    throw new ApiError(400, 'At least one of weightKg, measurements, or photoUrl is required', 'VALIDATION_ERROR');
  }
  if (weightKg !== undefined && weightKg !== null) {
    if (typeof weightKg !== 'number' || Number.isNaN(weightKg) || weightKg <= 0) {
      throw new ApiError(400, 'weightKg must be a positive number', 'VALIDATION_ERROR');
    }
  }
  if (measurements !== undefined && measurements !== null) {
    if (typeof measurements !== 'object' || Array.isArray(measurements)) {
      throw new ApiError(400, 'measurements must be an object', 'VALIDATION_ERROR');
    }
  }
  if (photoUrl !== undefined && photoUrl !== null && typeof photoUrl !== 'string') {
    throw new ApiError(400, 'photoUrl must be a string', 'VALIDATION_ERROR');
  }

  let parsedLoggedAt = new Date();
  if (loggedAt !== undefined) {
    parsedLoggedAt = new Date(loggedAt);
    if (Number.isNaN(parsedLoggedAt.getTime())) {
      throw new ApiError(400, 'loggedAt must be a valid date', 'VALIDATION_ERROR');
    }
    if (parsedLoggedAt.getTime() > Date.now() + 60_000) {
      throw new ApiError(400, 'loggedAt cannot be in the future', 'VALIDATION_ERROR');
    }
  }

  const log = await prisma.progressLog.create({
    data: {
      clientId: req.user.id,
      loggedAt: parsedLoggedAt,
      weightKg: weightKg ?? null,
      measurements: measurements ?? undefined,
      photoUrl: photoUrl ?? null,
      note: note?.trim() || null,
    },
  });
  res.status(201).json(log);
});

const remove = asyncHandler(async (req, res) => {
  const log = await prisma.progressLog.findFirst({ where: { id: req.params.id, clientId: req.user.id } });
  if (!log) throw new ApiError(404, 'Progress log not found', 'NOT_FOUND');
  await prisma.progressLog.delete({ where: { id: log.id } });
  res.status(204).send();
});

module.exports = { list, create, remove };
