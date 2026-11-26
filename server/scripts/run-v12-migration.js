const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function runMigration() {
  try {
    console.log('Connecting to MySQL via Prisma...');

    // 1. Add senderId, senderName, targetRole to notification table
    const columns = [
      { name: 'senderId', sql: 'ALTER TABLE `notification` ADD COLUMN `senderId` VARCHAR(191) NULL AFTER `referenceId`' },
      { name: 'senderName', sql: 'ALTER TABLE `notification` ADD COLUMN `senderName` VARCHAR(191) NULL AFTER `senderId`' },
      { name: 'targetRole', sql: 'ALTER TABLE `notification` ADD COLUMN `targetRole` VARCHAR(64) NULL AFTER `senderName`' }
    ];

    for (const col of columns) {
      try {
        await prisma.$executeRawUnsafe(col.sql);
        console.log(`Added column ${col.name}`);
      } catch (e) {
        if (e.message && (e.message.includes('Duplicate column') || e.message.includes('already exists'))) {
          console.log(`Column ${col.name} already exists.`);
        } else {
          console.log(`Column ${col.name} note:`, e.message);
        }
      }
    }

    // 2. Create user_notification_preference table
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`user_notification_preference\` (
        \`id\` VARCHAR(191) NOT NULL PRIMARY KEY,
        \`userId\` VARCHAR(191) NOT NULL UNIQUE,
        \`emailNotifications\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`browserNotifications\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`appointmentAlerts\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`jobAlerts\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`systemAlerts\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`hospitalAlerts\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`createdAt\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updatedAt\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX \`idx_notif_pref_user\` (\`userId\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log('user_notification_preference table ensured.');

    // 3. Optimize indexes
    try {
      await prisma.$executeRawUnsafe(`CREATE INDEX \`idx_notification_user_unread\` ON \`notification\` (\`userId\`, \`isRead\`, \`isDeleted\`)`);
      console.log('Index idx_notification_user_unread created.');
    } catch (e) {
      console.log('idx_notification_user_unread index note:', e.message);
    }

    try {
      await prisma.$executeRawUnsafe(`CREATE INDEX \`idx_notification_created_at\` ON \`notification\` (\`createdAt\`)`);
      console.log('Index idx_notification_created_at created.');
    } catch (e) {
      console.log('idx_notification_created_at index note:', e.message);
    }

    console.log('V12 migration completed successfully.');
  } catch (err) {
    console.error('Migration error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

runMigration();
