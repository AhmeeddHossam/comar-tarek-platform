const workoutService = require('../services/workout.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const myProgram = asyncHandler(async (req, res) => {
  const program = await workoutService.getActiveProgramForClient(req.user.id);
  if (!program) throw new ApiError(404, 'No active workout program yet', 'NOT_FOUND');
  res.json(program);
});

// body: { weekNumber, dayLabel, completedData: [{ exerciseId, setsCompleted, repsCompleted, weightKg }] }
const logWorkout = asyncHandler(async (req, res) => {
  const { weekNumber, dayLabel, completedData } = req.body;

  if (typeof weekNumber !== 'number' || !Number.isInteger(weekNumber) || weekNumber <= 0) {
    throw new ApiError(400, 'weekNumber must be a positive integer', 'VALIDATION_ERROR');
  }
  if (typeof dayLabel !== 'string' || !dayLabel.trim()) {
    throw new ApiError(400, 'dayLabel must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (!Array.isArray(completedData) || completedData.length === 0) {
    throw new ApiError(400, 'completedData must be a non-empty array', 'VALIDATION_ERROR');
  }
  for (const entry of completedData) {
    if (typeof entry.exerciseId !== 'string' || !entry.exerciseId.trim()) {
      throw new ApiError(400, 'each completedData entry requires an exerciseId', 'VALIDATION_ERROR');
    }
  }

  const log = await workoutService.logWorkout({
    clientId: req.user.id,
    weekNumber,
    dayLabel,
    completedData,
  });
  res.status(201).json(log);
});

module.exports = { myProgram, logWorkout };
