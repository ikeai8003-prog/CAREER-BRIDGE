const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Checking notification columns...');
  const columns = await prisma.$queryRawUnsafe('DESCRIBE notification');
  const colNames = columns.map(c => c.Field);
  console.log('Existing columns:', colNames);

  if (!colNames.includes('platform')) {
    console.log('Adding platform column...');
    await prisma.$executeRawUnsafe('ALTER TABLE notification ADD COLUMN platform VARCHAR(64) NULL AFTER userId');
  }

  if (!colNames.includes('category')) {
    console.log('Adding category column...');
    await prisma.$executeRawUnsafe('ALTER TABLE notification ADD COLUMN category VARCHAR(128) NULL AFTER platform');
  }

  if (!colNames.includes('referenceId')) {
    console.log('Adding referenceId column...');
    await prisma.$executeRawUnsafe('ALTER TABLE notification ADD COLUMN referenceId VARCHAR(191) NULL AFTER type');
  }

  console.log('Checking updated notification columns...');
  const updatedCols = await prisma.$queryRawUnsafe('DESCRIBE notification');
  console.log('Updated columns:', updatedCols.map(c => c.Field));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
