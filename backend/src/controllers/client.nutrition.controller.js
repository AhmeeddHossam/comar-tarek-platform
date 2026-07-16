const nutritionService = require('../services/nutrition.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const myPlan = asyncHandler(async (req, res) => {
  const plan = await nutritionService.getActivePlanForClient(req.user.id);
  if (!plan) throw new ApiError(404, 'No active nutrition plan yet', 'NOT_FOUND');
  res.json(plan);
});

// body: { newFoodItemId }
const swapItem = asyncHandler(async (req, res) => {
  const { newFoodItemId } = req.body;
  const updated = await nutritionService.swapPlanItem({
    clientId: req.user.id,
    itemId: req.params.itemId,
    newFoodItemId,
    swappedById: req.user.id,
  });
  res.json(updated);
});

module.exports = { myPlan, swapItem };
