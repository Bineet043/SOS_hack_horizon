const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Clear old data
  await prisma.incident.deleteMany({});
  await prisma.responder.deleteMany({});
  await prisma.user.deleteMany({});

  // Real victim profile
  const user = await prisma.user.create({
    data: {
      name: 'John Doe',
      bloodType: 'O+',
      allergies: 'Penicillin, Peanuts',
      primaryPhysician: 'Dr. Smith - 555-0101',
      emergencyContact: 'Jane Doe - 555-0102',
    },
  });
  console.log(`Mock user created: ${user.id}`);

  // Responders near Tatanagar / Jamshedpur, Jharkhand
  // Tata Main Hospital area: ~22.8046, 86.2029
  const responders = [
    {
      type: 'Ambulance',
      name: 'Tatanagar Ambulance Unit 1',
      status: 'Available',
      latitude: 22.8060,
      longitude: 86.2045,
    },
    {
      type: 'Ambulance',
      name: 'Tatanagar Ambulance Unit 2',
      status: 'Available',
      latitude: 22.8025,
      longitude: 86.2010,
    },
    {
      type: 'Hospital',
      name: 'Tata Main Hospital',
      status: 'Available',
      latitude: 22.8046,
      longitude: 86.2029,
    },
    {
      type: 'Hospital',
      name: 'MGM Medical College',
      status: 'Available',
      latitude: 22.7932,
      longitude: 86.1934,
    },
  ];

  for (const r of responders) {
    await prisma.responder.create({ data: r });
  }
  console.log('Tatanagar responders seeded.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
