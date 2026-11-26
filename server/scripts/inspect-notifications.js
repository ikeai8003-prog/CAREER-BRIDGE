const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const notifs = await prisma.notification.findMany({ take: 3 });
  console.log('Sample Notification rows:', JSON.stringify(notifs, null, 2));

  const healthNotifs = await prisma.healthNotification.findMany({ take: 3 });
  console.log('Sample HealthNotification rows:', JSON.stringify(healthNotifs, null, 2));

  // Users and their roles/situations
  const users = await prisma.user.findMany({
    take: 10,
    select: {
      id: true,
      email: true,
      role: true,
      profile: {
        select: {
          fullName: true,
          lifeSituation: true,
          isPlaced: true,
        }
      }
    }
  });
  console.log('Sample Users:', JSON.stringify(users, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
