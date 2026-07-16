const prisma = require('../src/config/db');

const TIERS = [
  {
    key: 'silver',
    name: 'Silver',
    description: 'Training videos',
    featureFlags: { videos: true, nutrition: false, workoutProgram: false, appointments: false },
    sortOrder: 1,
  },
  {
    key: 'gold',
    name: 'Gold',
    description: 'Training videos + personalized nutrition plan',
    featureFlags: { videos: true, nutrition: true, workoutProgram: true, appointments: false },
    sortOrder: 2,
  },
];

async function main() {
  for (const tier of TIERS) {
    await prisma.tier.upsert({
      where: { key: tier.key },
      update: tier,
      create: tier,
    });
    console.log(`Upserted tier: ${tier.key}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
