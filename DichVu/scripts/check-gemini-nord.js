const fs = require('fs');
const { spawnSync } = require('child_process');
const env = fs.readFileSync('.env', 'utf8');
const match = env.match(/FLY_API_TOKEN=["']?(.*?)["']?(\r?\n|$)/);
if (match) {
  process.env.FLY_API_TOKEN = match[1].trim();
  process.env.FLY_ACCESS_TOKEN = match[1].trim();
}

const code = `
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const prods = await prisma.product.findMany({
    where: { slug: { in: ['gemini-advanced-18-thang', 'nordvpn-premium-1-nam'] } },
    include: { supplierMapping: { include: { supplier: true } } }
  });
  console.log(JSON.stringify(prods.map(p => ({
    title: p.title,
    slug: p.slug,
    isActive: p.isActive,
    mapping: p.supplierMapping ? {
      supplier: p.supplierMapping.supplier.code,
      code: p.supplierMapping.supplierProductCode,
      stock: p.supplierMapping.supplierStock,
      price: p.supplierMapping.supplierPrice,
      customConfig: p.supplierMapping.customConfig
    } : null
  })), null, 2));
}
run().finally(() => prisma.$disconnect());
`;

const b64 = Buffer.from(code).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;
const res = spawnSync('fly', ['ssh', 'console', '-C', cmd, '-a', 'daitruongstore'], { encoding: 'utf8', env: process.env });
console.log(res.stdout);
if (res.stderr) console.error(res.stderr);
