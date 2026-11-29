const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const order = await prisma.order.findUnique({
    where: { orderCode: 'ORD311057' },
    include: {
      orderItems: true,
      transactions: true,
    }
  });
  console.log('--- ORDER ORD311057 ---');
  console.log(JSON.stringify(order, null, 2));

  const intents = await prisma.paymentIntent.findMany({
    where: { orderId: order.id },
  });
  console.log('--- PAYMENT INTENTS ---');
  console.log(JSON.stringify(intents, null, 2));

  const recentTransactions = await prisma.paymentTransaction.findMany({
    take: 10,
    orderBy: { createdAt: 'desc' }
  });
  console.log('--- RECENT TRANSACTIONS ---');
  console.log(JSON.stringify(recentTransactions, null, 2));
}

main().finally(() => prisma.$disconnect());
