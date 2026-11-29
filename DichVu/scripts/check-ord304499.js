const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const order = await prisma.order.findUnique({
    where: { orderCode: 'ORD304499' },
    include: {
      orderItems: {
        include: { product: true }
      },
      deliveredItems: true,
      transactions: true,
    }
  });

  console.log('--- ORDER ORD304499 ---');
  console.log(JSON.stringify(order, null, 2));
}

main().finally(() => prisma.$disconnect());
