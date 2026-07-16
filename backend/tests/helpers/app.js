// Supertest drives the exported Express app directly (spins up an ephemeral
// listener per request) — no need to have `npm run dev` running separately.
// Quiet morgan's request logging so `jest` output stays readable.
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
const app = require('../../src/app');
app._router.stack = app._router.stack.filter((layer) => layer.name !== 'logger');

module.exports = app;
