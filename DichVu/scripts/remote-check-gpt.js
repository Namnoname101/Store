const fs = require('fs');
const { spawnSync } = require('child_process');

const envContent = fs.readFileSync('.env', 'utf8');
const match = envContent.match(/FLY_API_TOKEN=["']?(.*?)["']?(\r?\n|$)/);
if (match) {
  process.env.FLY_API_TOKEN = match[1].trim();
  process.env.FLY_ACCESS_TOKEN = match[1].trim();
}

const remoteScript = `
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    where: {
      OR: [
        { title: { contains: "GPT" } },
        { slug: { contains: "gpt" } },
        { title: { contains: "chat" } },
        { slug: { contains: "chat" } },
        { title: { contains: "ChatGPT" } }
      ]
    },
    include: {
      supplierMapping: {
        include: { supplier: true }
      }
    }
  });
  console.log("=== REMOTE PRODUCTS ===");
  products.forEach(p => {
    console.log({
      id: p.id,
      title: p.title,
      slug: p.slug,
      price: p.price,
      isActive: p.isActive,
      fulfillmentType: p.fulfillmentType,
      supplierCode: p.supplierMapping?.supplier?.code,
      supplierProductCode: p.supplierMapping?.supplierProductCode,
      supplierStock: p.supplierMapping?.supplierStock,
      customConfig: p.supplierMapping?.customConfig
    });
  });

  const recentOrders = await prisma.order.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      orderItems: {
        include: { product: true }
      }
    }
  });
  console.log("=== RECENT ORDERS ===");
  recentOrders.forEach(o => {
    console.log({
      orderCode: o.orderCode,
      status: o.status,
      upstreamStatus: o.upstreamStatus,
      upstreamError: o.upstreamError,
      createdAt: o.createdAt,
      items: o.orderItems.map(i => ({ title: i.product?.title, qty: i.quantity }))
    });
  });
}

main().finally(() => prisma.$disconnect());
`;

const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

const res = spawnSync('fly', ['ssh', 'console', '-C', cmd], {
  encoding: 'utf8',
  timeout: 60000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:', res.stdout);
console.log('STDERR:', res.stderr);
