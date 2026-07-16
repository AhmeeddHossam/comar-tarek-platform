const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

// Client counts + revenue, broken down per tier. Revenue = activeClientCount
// * tier.price; a tier with price still null (not yet set by the admin via
// PATCH /api/admin/tiers/:id) reports revenue 0 but flags `priceIsSet: false`
// so the UI can show "set a price" instead of a silent $0.
const stats = asyncHandler(async (req, res) => {
  const [tiers, clients] = await Promise.all([
    prisma.tier.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.profile.findMany({ where: { role: 'client' }, select: { tierId: true, isActive: true } }),
  ]);

  const countsByTier = new Map(tiers.map((t) => [t.id, { total: 0, active: 0 }]));
  let totalClients = 0;
  let totalActiveClients = 0;

  for (const client of clients) {
    totalClients += 1;
    if (client.isActive) totalActiveClients += 1;

    const bucket = client.tierId ? countsByTier.get(client.tierId) : null;
    if (bucket) {
      bucket.total += 1;
      if (client.isActive) bucket.active += 1;
    }
  }

  let totalRevenue = 0;
  const tierBreakdown = tiers.map((tier) => {
    const counts = countsByTier.get(tier.id) || { total: 0, active: 0 };
    const priceIsSet = tier.price !== null;
    const price = priceIsSet ? Number(tier.price) : 0;
    const revenue = priceIsSet ? counts.active * price : 0;
    totalRevenue += revenue;

    return {
      id: tier.id,
      key: tier.key,
      name: tier.name,
      price: priceIsSet ? price : null,
      priceIsSet,
      clientCount: counts.total,
      activeClientCount: counts.active,
      revenue,
    };
  });

  // Only crown a "top tier" once someone has actually generated revenue —
  // with everything at 0 (e.g. an unpriced tier with clients, or no clients
  // at all), there's no meaningful "top", and highlighting one arbitrarily
  // would be misleading (e.g. an empty priced tier over an active unpriced one).
  const topTier = tierBreakdown.reduce(
    (best, tier) => (tier.revenue > 0 && (best === null || tier.revenue > best.revenue) ? tier : best),
    null
  );

  res.json({
    totalClients,
    totalActiveClients,
    totalRevenue,
    tiers: tierBreakdown,
    topTierId: topTier ? topTier.id : null,
  });
});

module.exports = { stats };
