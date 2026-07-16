const prisma = require('../config/db');
const ApiError = require('../utils/apiError');

// ProgramExercise has no separate week/day model — just flat weekNumber +
// dayLabel fields — so grouping into weeks -> days happens here in JS,
// mirroring how nutrition.service.js post-processes meals/items after the
// relational fetch.
async function getActiveProgramForClient(clientId) {
  const program = await prisma.program.findFirst({
    where: { clientId, isActive: true },
    include: {
      exercises: { orderBy: [{ weekNumber: 'asc' }, { order: 'asc' }], include: { video: true } },
      logs: { orderBy: { completedAt: 'desc' } },
    },
  });

  if (!program) {
    return null;
  }

  // Logs are already sorted desc, so the first match per week/day key is the
  // most recently completed one.
  const lastLoggedByDay = new Map();
  for (const log of program.logs) {
    const key = `${log.weekNumber}::${log.dayLabel}`;
    if (!lastLoggedByDay.has(key)) lastLoggedByDay.set(key, log.completedAt);
  }

  const weeksMap = new Map();
  for (const exercise of program.exercises) {
    if (!weeksMap.has(exercise.weekNumber)) weeksMap.set(exercise.weekNumber, new Map());
    const daysMap = weeksMap.get(exercise.weekNumber);
    if (!daysMap.has(exercise.dayLabel)) daysMap.set(exercise.dayLabel, []);
    daysMap.get(exercise.dayLabel).push(exercise);
  }

  const weeks = [...weeksMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([weekNumber, daysMap]) => ({
      weekNumber,
      days: [...daysMap.entries()].map(([dayLabel, exercises]) => ({
        dayLabel,
        lastLoggedAt: lastLoggedByDay.get(`${weekNumber}::${dayLabel}`) || null,
        exercises: exercises.map((ex) => ({
          id: ex.id,
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          targetWeightKg: ex.targetWeightKg,
          video: ex.video ? { id: ex.video.id, title: ex.video.title } : null,
        })),
      })),
    }));

  return { id: program.id, title: program.title, weeks };
}

// Client-initiated log: every completedData[].exerciseId must actually
// belong to that client's active program's matching week/day — the same
// "never trust a client-supplied id without checking it's really theirs"
// posture as nutrition's swap validation.
async function logWorkout({ clientId, weekNumber, dayLabel, completedData }) {
  const program = await prisma.program.findFirst({
    where: { clientId, isActive: true },
    include: { exercises: true },
  });

  if (!program) {
    throw new ApiError(404, 'No active workout program', 'NOT_FOUND');
  }

  const validExerciseIds = new Set(
    program.exercises.filter((ex) => ex.weekNumber === weekNumber && ex.dayLabel === dayLabel).map((ex) => ex.id)
  );

  if (validExerciseIds.size === 0) {
    throw new ApiError(400, 'That week/day is not part of your active program', 'VALIDATION_ERROR');
  }

  for (const entry of completedData) {
    if (!validExerciseIds.has(entry.exerciseId)) {
      throw new ApiError(400, 'completedData references an exercise not in this workout day', 'VALIDATION_ERROR');
    }
  }

  return prisma.workoutLog.create({
    data: { clientId, programId: program.id, weekNumber, dayLabel, completedData },
  });
}

module.exports = {
  getActiveProgramForClient,
  logWorkout,
};
