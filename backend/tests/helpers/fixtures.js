const prisma = require('../../src/config/db');

async function getTiers() {
  const [silver, gold] = await Promise.all([
    prisma.tier.findUnique({ where: { key: 'silver' } }),
    prisma.tier.findUnique({ where: { key: 'gold' } }),
  ]);
  if (!silver || !gold) {
    throw new Error('Silver/Gold tiers not found — run `node scripts/seedTiers.js` first');
  }
  return { silver, gold };
}

module.exports = { getTiers };
