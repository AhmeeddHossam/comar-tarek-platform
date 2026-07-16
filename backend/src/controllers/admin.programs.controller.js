const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

// body: { clientId, title, exercises: [{ weekNumber, dayLabel, name, videoId?, sets, reps, targetWeightKg?, order? }] }
const create = asyncHandler(async (req, res) => {
  const { clientId, title, exercises } = req.body;

  if (typeof clientId !== 'string' || !clientId.trim()) {
    throw new ApiError(400, 'clientId must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (typeof title !== 'string' || !title.trim()) {
    throw new ApiError(400, 'title must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (exercises !== undefined && !Array.isArray(exercises)) {
    throw new ApiError(400, 'exercises must be an array', 'VALIDATION_ERROR');
  }
  for (const ex of exercises || []) {
    if (typeof ex.weekNumber !== 'number' || !Number.isInteger(ex.weekNumber) || ex.weekNumber <= 0) {
      throw new ApiError(400, 'each exercise requires a positive integer weekNumber', 'VALIDATION_ERROR');
    }
    if (typeof ex.dayLabel !== 'string' || !ex.dayLabel.trim()) {
      throw new ApiError(400, 'each exercise requires a non-empty dayLabel', 'VALIDATION_ERROR');
    }
    if (typeof ex.name !== 'string' || !ex.name.trim()) {
      throw new ApiError(400, 'each exercise requires a non-empty name', 'VALIDATION_ERROR');
    }
    if (typeof ex.sets !== 'number' || Number.isNaN(ex.sets) || ex.sets <= 0) {
      throw new ApiError(400, 'each exercise requires sets to be a positive number', 'VALIDATION_ERROR');
    }
    if (typeof ex.reps !== 'string' || !ex.reps.trim()) {
      throw new ApiError(400, 'each exercise requires a non-empty reps value', 'VALIDATION_ERROR');
    }
  }

  const client = await prisma.profile.findUnique({ where: { id: clientId } });
  if (!client || client.role !== 'client') {
    throw new ApiError(400, 'clientId must reference an existing client account', 'VALIDATION_ERROR');
  }

  const program = await prisma.$transaction(async (tx) => {
    // Only one active program per client, same rule as nutrition plans.
    await tx.program.updateMany({ where: { clientId, isActive: true }, data: { isActive: false } });

    return tx.program.create({
      data: {
        clientId,
        title,
        isActive: true,
        createdById: req.user.id,
        exercises: {
          create: (exercises || []).map((ex, i) => ({
            weekNumber: ex.weekNumber,
            dayLabel: ex.dayLabel,
            name: ex.name,
            videoId: ex.videoId || null,
            sets: ex.sets,
            reps: ex.reps,
            targetWeightKg: ex.targetWeightKg ?? null,
            order: ex.order ?? i,
          })),
        },
      },
      include: { exercises: { include: { video: true } } },
    });
  });

  res.status(201).json(program);
});

const list = asyncHandler(async (req, res) => {
  const programs = await prisma.program.findMany({
    include: {
      client: { select: { id: true, name: true } },
      exercises: { select: { id: true, weekNumber: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(programs);
});

const getById = asyncHandler(async (req, res) => {
  const program = await prisma.program.findUnique({
    where: { id: req.params.id },
    include: {
      client: { select: { id: true, name: true } },
      exercises: { orderBy: [{ weekNumber: 'asc' }, { order: 'asc' }], include: { video: true } },
    },
  });
  if (!program) throw new ApiError(404, 'Workout program not found', 'NOT_FOUND');
  res.json(program);
});

const getByClient = asyncHandler(async (req, res) => {
  const program = await prisma.program.findFirst({
    where: { clientId: req.params.clientId, isActive: true },
    include: {
      exercises: { orderBy: [{ weekNumber: 'asc' }, { order: 'asc' }], include: { video: true } },
    },
  });
  if (!program) throw new ApiError(404, 'No active program for this client', 'NOT_FOUND');
  res.json(program);
});

const update = asyncHandler(async (req, res) => {
  const { title, isActive } = req.body;
  const program = await prisma.program.update({
    where: { id: req.params.id },
    data: { title, isActive },
  });
  res.json(program);
});

const remove = asyncHandler(async (req, res) => {
  await prisma.program.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.status(204).send();
});

module.exports = { list, getById, create, getByClient, update, remove };
