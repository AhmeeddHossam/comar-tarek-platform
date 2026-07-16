const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const list = asyncHandler(async (req, res) => {
  const foods = await prisma.foodItem.findMany({
    where: { isActive: true },
    include: { alternativesFrom: { include: { alternativeFoodItem: true } } },
    orderBy: { name: 'asc' },
  });
  res.json(foods);
});

function validateMacros({ name, servingSizeGrams, calories, proteinG, carbsG, fatG }, { requireAll }) {
  if (requireAll || name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      throw new ApiError(400, 'name must be a non-empty string', 'VALIDATION_ERROR');
    }
  }
  const numericFields = { servingSizeGrams, calories, proteinG, carbsG, fatG };
  for (const [field, value] of Object.entries(numericFields)) {
    if (requireAll || value !== undefined) {
      if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
        throw new ApiError(400, `${field} must be a non-negative number`, 'VALIDATION_ERROR');
      }
    }
  }
}

const create = asyncHandler(async (req, res) => {
  const { name, servingSizeGrams, calories, proteinG, carbsG, fatG, category } = req.body;
  validateMacros(req.body, { requireAll: true });
  const food = await prisma.foodItem.create({
    data: {
      name,
      servingSizeGrams,
      calories,
      proteinG,
      carbsG,
      fatG,
      category,
      createdById: req.user.id,
    },
  });
  res.status(201).json(food);
});

const update = asyncHandler(async (req, res) => {
  const { name, servingSizeGrams, calories, proteinG, carbsG, fatG, category, isActive } = req.body;
  validateMacros(req.body, { requireAll: false });
  const food = await prisma.foodItem.update({
    where: { id: req.params.id },
    data: { name, servingSizeGrams, calories, proteinG, carbsG, fatG, category, isActive },
  });
  res.json(food);
});

const remove = asyncHandler(async (req, res) => {
  await prisma.foodItem.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.status(204).send();
});

// body: { alternativeFoodItemIds: string[] } — replaces the full approved-swap set for this food.
const setAlternatives = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { alternativeFoodItemIds } = req.body;

  if (!Array.isArray(alternativeFoodItemIds)) {
    throw new ApiError(400, 'alternativeFoodItemIds must be an array', 'VALIDATION_ERROR');
  }

  const food = await prisma.foodItem.findUnique({ where: { id } });
  if (!food) throw new ApiError(404, 'Food item not found', 'NOT_FOUND');

  await prisma.$transaction(async (tx) => {
    await tx.foodAlternative.deleteMany({ where: { foodItemId: id } });
    if (alternativeFoodItemIds.length) {
      await tx.foodAlternative.createMany({
        data: alternativeFoodItemIds
          .filter((altId) => altId !== id)
          .map((alternativeFoodItemId) => ({ foodItemId: id, alternativeFoodItemId })),
      });
    }
  });

  const updated = await prisma.foodItem.findUnique({
    where: { id },
    include: { alternativesFrom: { include: { alternativeFoodItem: true } } },
  });
  res.json(updated);
});

module.exports = { list, create, update, remove, setAlternatives };
