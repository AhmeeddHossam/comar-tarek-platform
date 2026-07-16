const express = require('express');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

const dashboardController = require('../controllers/admin.dashboard.controller');
const tiersController = require('../controllers/admin.tiers.controller');
const usersController = require('../controllers/admin.users.controller');
const videosController = require('../controllers/admin.videos.controller');
const foodsController = require('../controllers/admin.foods.controller');
const nutritionPlansController = require('../controllers/admin.nutritionPlans.controller');
const programsController = require('../controllers/admin.programs.controller');

const router = express.Router();

// Every route in this file requires an authenticated admin.
router.use(auth, requireRole('admin'));

router.get('/dashboard/stats', dashboardController.stats);

router.get('/tiers', tiersController.list);
router.post('/tiers', tiersController.create);
router.patch('/tiers/:id', tiersController.update);

router.get('/users', usersController.list);
router.post('/users', usersController.create);
router.get('/users/:id', usersController.getById);
router.patch('/users/:id', usersController.update);
router.delete('/users/:id', usersController.remove);
router.get('/users/:id/progress', usersController.progressForUser);

router.get('/videos', videosController.list);
router.post('/videos/direct-upload-url', videosController.createUploadSlot);
router.patch('/videos/:id', videosController.update);
router.patch('/videos/:id/assign', videosController.assign);
router.delete('/videos/:id', videosController.remove);

router.get('/foods', foodsController.list);
router.post('/foods', foodsController.create);
router.patch('/foods/:id', foodsController.update);
router.delete('/foods/:id', foodsController.remove);
router.patch('/foods/:id/alternatives', foodsController.setAlternatives);

router.get('/nutrition-plans', nutritionPlansController.list);
router.post('/nutrition-plans', nutritionPlansController.create);
router.get('/nutrition-plans/client/:clientId', nutritionPlansController.getByClient);
router.get('/nutrition-plans/:id', nutritionPlansController.getById);
router.patch('/nutrition-plans/:id', nutritionPlansController.update);
router.delete('/nutrition-plans/:id', nutritionPlansController.remove);

router.get('/programs', programsController.list);
router.post('/programs', programsController.create);
router.get('/programs/client/:clientId', programsController.getByClient);
router.get('/programs/:id', programsController.getById);
router.patch('/programs/:id', programsController.update);
router.delete('/programs/:id', programsController.remove);

module.exports = router;
