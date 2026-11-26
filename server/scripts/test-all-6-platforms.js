const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testWithToken(email, label) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { profile: true }
  });
  if (!user) {
    console.log(`User ${email} not found`);
    return;
  }

  // Get a token by calling demo-login or generate jwt
  const jwt = require('jsonwebtoken');
  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.profile?.fullName || 'User',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600
    },
    'careerbridge_jwt_secret_dev_key_at_least_32_chars_long_2026'
  );

  const res = await fetch('http://localhost:8080/api/notifications', {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json();
  console.log(`\n=== Label: ${label} (${email}) ===`);
  console.log(`User Role: ${user.role}, LifeSituation: ${user.profile?.lifeSituation}, isPlaced: ${user.profile?.isPlaced}`);
  console.log(`Detected Platform: ${data.platform}`);
  console.log(`Total: ${data.total}, Unread: ${data.unreadCount}`);
  console.log(`Categories count: ${data.categories?.length}`);
  console.log(`Categories:`, data.categories?.map(c => `${c.name} (${c.count} total, ${c.unreadCount} unread)`));
}

async function run() {
  await testWithToken('ananya.rao@example.com', 'Pregnant Women Portal');
  await testWithToken('meera.patel@example.com', 'Maternity Leave Portal');
  await testWithToken('priya.sharma@example.com', 'Career Break Portal');
  await testWithToken('careerbreak.ticket.test@careerbridge.org', 'Placed Employee Portal');
  await testWithToken('hospb.d99c99f6@example.com', 'Hospital Portal');
  await testWithToken('admin@careerbridge.org', 'Admin Portal');
}

run().catch(console.error).finally(() => prisma.$disconnect());
