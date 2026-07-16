const prisma = require('../config/db');
const ApiError = require('../utils/apiError');

// Macros are never denormalized/stored per-plan-item — always computed here
// from the food's per-serving macros scaled to the prescribed grams, so
// editing a FoodItem's macros instantly corrects every plan referencing it.
function scaleMacros(foodItem, grams) {
  const ratio = grams / foodItem.servingSizeGrams;
  return {
    calories: round1(foodItem.calories * ratio),
    proteinG: round1(foodItem.proteinG * ratio),
    carbsG: round1(foodItem.carbsG * ratio),
    fatG: round1(foodItem.fatG * ratio),
  };
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

async function getActivePlanForClient(clientId) {
  const plan = await prisma.nutritionPlan.findFirst({
    where: { clientId, isActive: true },
    include: {
      meals: {
        orderBy: { order: 'asc' },
        include: {
          items: {
            include: {
              foodItem: true,
              originalFoodItem: { include: { alternativesFrom: { include: { alternativeFoodItem: true } } } },
            },
          },
        },
      },
    },
  });

  if (!plan) {
    return null;
  }

  return {
    ...plan,
    meals: plan.meals.map((meal) => ({
      ...meal,
      items: meal.items.map((item) => {
        // The swappable set is always anchored to the ORIGINAL prescribed
        // food (what swapPlanItem validates against), not whatever is
        // currently selected — otherwise swapping once could silently
        // strand the client with no further swap options. It includes the
        // original itself (so a swapped-away client can switch back),
        // minus whichever food is currently selected.
        const candidates = [
          item.originalFoodItem,
          ...item.originalFoodItem.alternativesFrom.map((a) => a.alternativeFoodItem),
        ];
        const approvedAlternatives = candidates.filter((f) => f.id !== item.foodItemId);

        return {
          id: item.id,
          grams: item.grams,
          food: item.foodItem,
          macros: scaleMacros(item.foodItem, item.grams),
          wasSwapped: item.foodItemId !== item.originalFoodItemId,
          originalFood: item.originalFoodItem,
          approvedAlternatives,
        };
      }),
    })),
  };
}

// Client-initiated swap: the requested food must be one of the ORIGINAL
// food's trainer-approved alternatives, or the original itself (swap back).
// Freeform food entry is never allowed.
async function swapPlanItem({ clientId, itemId, newFoodItemId, swappedById }) {
  const item = await prisma.nutritionPlanItem.findFirst({
    where: { id: itemId, meal: { plan: { clientId, isActive: true } } },
    include: { originalFoodItem: { include: { alternativesFrom: true } } },
  });

  if (!item) {
    throw new ApiError(404, 'Nutrition plan item not found', 'NOT_FOUND');
  }

  const isOriginal = newFoodItemId === item.originalFoodItemId;
  const isApprovedAlternative = item.originalFoodItem.alternativesFrom.some(
    (a) => a.alternativeFoodItemId === newFoodItemId
  );

  if (!isOriginal && !isApprovedAlternative) {
    throw new ApiError(400, 'That food is not an approved alternative for this item', 'INVALID_SWAP');
  }

  return prisma.nutritionPlanItem.update({
    where: { id: itemId },
    data: {
      foodItemId: newFoodItemId,
      swappedAt: isOriginal ? null : new Date(),
      swappedById: isOriginal ? null : swappedById,
    },
    include: { foodItem: true, originalFoodItem: true },
  });
}

module.exports = {
  scaleMacros,
  getActivePlanForClient,
  swapPlanItem,
};
