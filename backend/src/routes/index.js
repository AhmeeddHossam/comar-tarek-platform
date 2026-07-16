const express = require('express');
const adminRoutes = require('./admin.routes');
const clientRoutes = require('./client.routes');
const webhookRoutes = require('./webhooks.routes');

const router = express.Router();

router.use('/admin', adminRoutes);
router.use('/client', clientRoutes);
router.use('/webhooks', webhookRoutes);

module.exports = router;
