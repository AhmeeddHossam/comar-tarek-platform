const express = require('express');
const auth = require('../middleware/auth');
const requireTierFeature = require('../middleware/requireTierFeature');

const meController = require('../controllers/client.me.controller');
const videosController = require('../controllers/client.videos.controller');
const nutritionController = require('../controllers/client.nutrition.controller');
const workoutController = require('../controllers/client.workout.controller');
const progressController = require('../controllers/client.progress.controller');

const router = express.Router();

// Every route in this file requires an authenticated user (admin or client).
router.use(auth);

router.get('/me', meController.me);
router.patch('/me', meController.update);

router.get('/progress', progressController.list);
router.post('/progress', progressController.create);
router.delete('/progress/:id', progressController.remove);

router.get('/videos', requireTierFeature('videos'), videosController.list);
router.get('/videos/:id/play', requireTierFeature('videos'), videosController.play);

router.get('/nutrition/my-plan', requireTierFeature('nutrition'), nutritionController.myPlan);
router.post('/nutrition/my-plan/items/:itemId/swap', requireTierFeature('nutrition'), nutritionController.swapItem);

router.get('/workout/my-program', requireTierFeature('workoutProgram'), workoutController.myProgram);
router.post('/workout/my-program/log', requireTierFeature('workoutProgram'), workoutController.logWorkout);

module.exports = router;
