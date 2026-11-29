const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const logs = await prisma.auditLog.findMany({
    where: {
      createdAt: {
        gte: new Date('2026-10-28T00:00:00Z')
      }
    },
    orderBy: { createdAt: 'desc' },
    take: 10
  });
  console.log('--- AUDIT LOGS FOR 2026-10-28 ---');
  console.log(JSON.stringify(logs, null, 2));
}

main().finally(() => prisma.$disconnect());
