async function testEndpoint(role, journey) {
  const loginRes = await fetch('http://localhost:8080/api/auth/demo-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, journey, roleKey: journey || role.toLowerCase() })
  });
  const loginData = await loginRes.json();
  const token = loginData.token;
  if (!token) {
    console.error(`Login failed for ${role}/${journey}:`, loginData);
    return;
  }

  const notifRes = await fetch('http://localhost:8080/api/notifications', {
    headers: { Authorization: `Bearer ${token}` }
  });
  const notifData = await notifRes.json();
  console.log(`\n=== Role: ${role}, Journey: ${journey} ===`);
  console.log(`Detected Platform: ${notifData.platform}`);
  console.log(`Total: ${notifData.total}, Unread: ${notifData.unreadCount}`);
  console.log(`Categories count: ${notifData.categories?.length}`);
  console.log(`Categories:`, notifData.categories?.map(c => `${c.name} (${c.count} total, ${c.unreadCount} unread)`));
  console.log(`First 2 notifications:`, notifData.notifications?.slice(0, 2).map(n => ({
    id: n.id,
    category: n.category,
    title: n.title,
    targetTab: n.targetTab
  })));
}

async function run() {
  await testEndpoint('RETURNER', 'PREGNANT');
  await testEndpoint('RETURNER', 'MATERNITY_LEAVE');
  await testEndpoint('RETURNER', 'CAREER_BREAK');
  await testEndpoint('ADMIN');
  await testEndpoint('HOSPITAL_ADMIN');
}

run().catch(console.error);
