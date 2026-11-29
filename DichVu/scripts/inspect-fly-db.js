const fs = require('fs');
const { spawnSync } = require('child_process');

const env = fs.readFileSync('.env', 'utf8');
const token = env.match(/^\s*FLY_API_TOKEN\s*=\s*['"]?(.*?)['"]?\s*$/m)?.[1]?.trim();

const code = `
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const products = await prisma.product.findMany();
  console.log('Total products on Fly:', products.length);
  for (const p of products) {
    if (/DKey|NCC|BHF|Xoài Non|Shop Xoài/i.test(p.title + ' ' + p.description + ' ' + p.slug)) {
      console.log('--- FOUND ON FLY DB ---');
      console.log('ID:', p.id);
      console.log('Slug:', p.slug);
      console.log('Title:', p.title);
      console.log('Description:', p.description);
    }
  }
  await prisma.$disconnect();
}
run().catch(e => { console.error(e); process.exit(1); });
`;

const b64 = Buffer.from(code).toString('base64');
const cmd = `node -e "eval(Buffer.from('${b64}','base64').toString())"`;

console.log('Connecting to Fly.io ssh console with app daitruongstore...');
const res = spawnSync('fly.exe', ['ssh', 'console', '-a', 'daitruongstore', '-C', cmd], {
  env: { ...process.env, FLY_API_TOKEN: token, FLY_ACCESS_TOKEN: token },
  encoding: 'utf8',
  timeout: 30000,
});

console.log('Stdout:', res.stdout);
console.log('Stderr:', res.stderr);
if (res.error) console.error('Error:', res.error);
