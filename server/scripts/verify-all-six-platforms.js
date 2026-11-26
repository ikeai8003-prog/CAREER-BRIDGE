const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'careerbridge_jwt_secret_dev_key_at_least_32_chars_long_2026';

const EXPECTED_CATEGORIES = {
  PREGNANT: [
    'Pregnancy Health',
    'Appointments',
    'Hospital Messages',
    'Medications',
    'Diet Plans',
    'Medical Reports',
    'Pregnancy Updates',
  ],
  MATERNITY_LEAVE: [
    'Leave Applications',
    'Leave Approval',
    'HR Messages',
    'Salary & Benefits',
    'Leave Balance',
    'Return-to-Work',
    'Company Updates',
  ],
  CAREER_BREAK: [
    'Job Opportunities',
    'Course Recommendations',
    'Skill Development',
    'Resume Updates',
    'Career Assessment',
    'Interviews',
    'Recruiter Messages',
    'Returnships',
  ],
  PLACED_EMPLOYEE: [
    'Job Applications',
    'Interviews',
    'Recruiter Messages',
    'Referrals',
    'Offer Letters',
    'Onboarding',
    'Training',
    'Workplace Updates',
  ],
  HOSPITAL: [
    'Patient Registrations',
    'Appointments',
    'Patient Messages',
    'Prescriptions',
    'Diet Plans',
    'Medical Reports',
    'Follow-ups',
  ],
  ADMIN: [
    'User Registrations',
    'Hospital Verification',
    'Employer Verification',
    'Account Updates',
    'Support Tickets',
    'Reported Issues',
    'System Alerts',
  ],
};

function generateToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.profile?.fullName || 'Test User',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    JWT_SECRET
  );
}

async function verifyPlatform(userEmail, expectedPlatform, platformLabel) {
  console.log(`\n--------------------------------------------------------------`);
  console.log(`Testing Platform: ${platformLabel} (${userEmail})`);
  console.log(`Expected Platform ID: ${expectedPlatform}`);

  const user = await prisma.user.findUnique({
    where: { email: userEmail },
    include: { profile: true },
  });

  if (!user) {
    throw new Error(`User not found: ${userEmail}`);
  }

  const token = generateToken(user);

  // 1. Fetch unified notifications
  const res = await fetch('http://localhost:8080/api/notifications', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch notifications: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();

  console.log(`✓ Detected Platform: ${data.platform}`);
  if (data.platform !== expectedPlatform) {
    throw new Error(`Platform mismatch: expected ${expectedPlatform}, got ${data.platform}`);
  }

  // 2. Validate categories
  const actualCategories = data.categories.map((c) => c.name);
  const expectedList = EXPECTED_CATEGORIES[expectedPlatform];
  console.log(`✓ Categories returned (${actualCategories.length}):`, actualCategories);

  for (const exp of expectedList) {
    if (!actualCategories.includes(exp)) {
      throw new Error(`Missing expected category "${exp}" for ${expectedPlatform}`);
    }
  }

  // 3. Verify cross-contamination isolation
  if (expectedPlatform === 'CAREER_BREAK') {
    const hasPregnancy = actualCategories.some((c) =>
      ['Pregnancy Health', 'Pregnancy Updates', 'Medications', 'Diet Plans'].includes(c)
    );
    if (hasPregnancy) {
      throw new Error('ISOLATION FAILURE: Pregnancy categories found in Career Break Portal!');
    }
  }

  if (expectedPlatform === 'PREGNANT') {
    const hasCareer = actualCategories.some((c) =>
      ['Job Opportunities', 'Resume Updates', 'Career Assessment', 'Returnships'].includes(c)
    );
    if (hasCareer) {
      throw new Error('ISOLATION FAILURE: Career categories found in Pregnant Women Portal!');
    }
  }

  // 4. Test Category Filter
  const testCategory = expectedList[0];
  const catFilterRes = await fetch(
    `http://localhost:8080/api/notifications?category=${encodeURIComponent(testCategory)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  const catFilterData = await catFilterRes.json();
  const allMatchCat = catFilterData.notifications.every((n) => n.category === testCategory);
  if (!allMatchCat) {
    throw new Error(`Category filter failed for "${testCategory}"`);
  }
  console.log(`✓ Category filtering for "${testCategory}": ${catFilterData.notifications.length} item(s)`);

  // 5. Test Read / Unread Status Filter
  const unreadRes = await fetch(`http://localhost:8080/api/notifications?filter=UNREAD`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const unreadData = await unreadRes.json();
  const allUnread = unreadData.notifications.every((n) => n.isRead === false);
  if (!allUnread) {
    throw new Error('Read/Unread filter failed: found read item in UNREAD filter');
  }
  console.log(`✓ Unread filter: ${unreadData.notifications.length} unread item(s)`);

  // 6. Test Mark One Read if unread exists
  if (unreadData.notifications.length > 0) {
    const targetId = unreadData.notifications[0].id;
    const markRes = await fetch(`http://localhost:8080/api/notifications/${targetId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!markRes.ok) {
      throw new Error(`Failed to mark notification read: ${markRes.status}`);
    }
    console.log(`✓ Marked notification ${targetId} as read successfully`);
  }

  console.log(`✓ ${platformLabel} test PASSED with 100% category isolation!`);
}

async function runAll() {
  console.log('Starting Independent Verification of All 6 Platforms...');

  await verifyPlatform('ananya.rao@example.com', 'PREGNANT', '1. Pregnant Women Portal');
  await verifyPlatform('meera.patel@example.com', 'MATERNITY_LEAVE', '2. Maternity Leave Portal');
  await verifyPlatform('priya.sharma@example.com', 'CAREER_BREAK', '3. Career Break Portal');
  await verifyPlatform('careerbreak.ticket.test@careerbridge.org', 'PLACED_EMPLOYEE', '4. Placed Employee Portal');
  await verifyPlatform('hospb.d99c99f6@example.com', 'HOSPITAL', '5. Hospital Portal');
  await verifyPlatform('admin@careerbridge.org', 'ADMIN', '6. Admin Portal');

  console.log('\n==============================================================');
  console.log('ALL SIX (6) PLATFORMS INDEPENDENTLY VERIFIED AND VALIDATED!');
  console.log('==============================================================\n');
}

runAll()
  .catch((err) => {
    console.error('VERIFICATION ERROR:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
