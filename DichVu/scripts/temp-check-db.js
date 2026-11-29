const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const prods = await prisma.product.findMany();
  for (const p of prods) {
    if (/DKey|NCC|BHF|bảo hành/i.test(p.title + ' ' + p.description)) {
      console.log('HIT:', p.id, p.slug, 'TITLE:', p.title);
      console.log('DESC:', p.description);
      console.log('---');
    }
  }
}
main().catch(console.error).finally(() => prisma.$disconnect());
