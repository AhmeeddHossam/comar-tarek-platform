const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

// body: { clientId, title, meals: [{ name, order, items: [{ foodItemId, grams }] }] }
// originalFoodItemId is always set equal to foodItemId at creation time —
// it only diverges once the client performs a swap.
const create = asyncHandler(async (req, res) => {
  const { clientId, title, meals } = req.body;

  if (typeof clientId !== 'string' || !clientId.trim()) {
    throw new ApiError(400, 'clientId must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (typeof title !== 'string' || !title.trim()) {
    throw new ApiError(400, 'title must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (meals !== undefined && !Array.isArray(meals)) {
    throw new ApiError(400, 'meals must be an array', 'VALIDATION_ERROR');
  }
  for (const meal of meals || []) {
    if (typeof meal.name !== 'string' || !meal.name.trim()) {
      throw new ApiError(400, 'each meal requires a non-empty name', 'VALIDATION_ERROR');
    }
    if (meal.items !== undefined && !Array.isArray(meal.items)) {
      throw new ApiError(400, 'meal.items must be an array', 'VALIDATION_ERROR');
    }
    for (const item of meal.items || []) {
      if (typeof item.foodItemId !== 'string' || !item.foodItemId.trim()) {
        throw new ApiError(400, 'each item requires a foodItemId', 'VALIDATION_ERROR');
      }
      if (typeof item.grams !== 'number' || Number.isNaN(item.grams) || item.grams <= 0) {
        throw new ApiError(400, 'each item requires grams to be a positive number', 'VALIDATION_ERROR');
      }
    }
  }

  const client = await prisma.profile.findUnique({ where: { id: clientId } });
  if (!client || client.role !== 'client') {
    throw new ApiError(400, 'clientId must reference an existing client account', 'VALIDATION_ERROR');
  }

  const plan = await prisma.$transaction(async (tx) => {
    // Only one active plan per client.
    await tx.nutritionPlan.updateMany({ where: { clientId, isActive: true }, data: { isActive: false } });

    return tx.nutritionPlan.create({
      data: {
        clientId,
        title,
        isActive: true,
        createdById: req.user.id,
        meals: {
          create: (meals || []).map((meal) => ({
            name: meal.name,
            order: meal.order ?? 0,
            items: {
              create: (meal.items || []).map((item) => ({
                foodItemId: item.foodItemId,
                originalFoodItemId: item.foodItemId,
                grams: item.grams,
              })),
            },
          })),
        },
      },
      include: { meals: { include: { items: true } } },
    });
  });

  res.status(201).json(plan);
});

const list = asyncHandler(async (req, res) => {
  const plans = await prisma.nutritionPlan.findMany({
    include: {
      client: { select: { id: true, name: true } },
      meals: { select: { id: true, items: { select: { id: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(plans);
});

const getById = asyncHandler(async (req, res) => {
  const plan = await prisma.nutritionPlan.findUnique({
    where: { id: req.params.id },
    include: {
      client: { select: { id: true, name: true } },
      meals: { orderBy: { order: 'asc' }, include: { items: { include: { foodItem: true, originalFoodItem: true } } } },
    },
  });
  if (!plan) throw new ApiError(404, 'Nutrition plan not found', 'NOT_FOUND');
  res.json(plan);
});

const getByClient = asyncHandler(async (req, res) => {
  const plan = await prisma.nutritionPlan.findFirst({
    where: { clientId: req.params.clientId, isActive: true },
    include: {
      meals: { orderBy: { order: 'asc' }, include: { items: { include: { foodItem: true, originalFoodItem: true } } } },
    },
  });
  if (!plan) throw new ApiError(404, 'No active plan for this client', 'NOT_FOUND');
  res.json(plan);
});

const update = asyncHandler(async (req, res) => {
  const { title, isActive } = req.body;
  const plan = await prisma.nutritionPlan.update({
    where: { id: req.params.id },
    data: { title, isActive },
  });
  res.json(plan);
});

const remove = asyncHandler(async (req, res) => {
  await prisma.nutritionPlan.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.status(204).send();
});

module.exports = { list, getById, create, getByClient, update, remove };
