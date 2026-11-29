const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.product.findMany({
  where: {
    OR: [
      { slug: { contains: 'codex' } },
      { title: { contains: 'Codex' } }
    ]
  },
  select: { id: true, slug: true, title: true, description: true }
}).then(p => {
  console.log(JSON.stringify(p, null, 2));
  prisma.$disconnect();
}).catch(e => {
  console.log('Error:', e.message);
  prisma.$disconnect();
});
