const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const dir = path.join(process.cwd(), 'public', 'images', 'products');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const products = await prisma.product.findMany();
  console.log(`Checking ${products.length} products for genzshop thumbnails...`);

  for (const p of products) {
    if (p.thumbnailUrl && p.thumbnailUrl.includes('genzshop.vn')) {
      const filename = path.basename(p.thumbnailUrl.split('?')[0]);
      const localRelPath = `/images/products/${filename}`;
      const localAbsPath = path.join(dir, filename);

      console.log(`Downloading ${p.thumbnailUrl} -> ${localRelPath}`);
      try {
        const res = await fetch(p.thumbnailUrl);
        if (res.ok) {
          const buffer = Buffer.from(await res.arrayBuffer());
          fs.writeFileSync(localAbsPath, buffer);
          console.log(`  ✓ Saved ${filename} (${buffer.length} bytes)`);

          await prisma.product.update({
            where: { id: p.id },
            data: { thumbnailUrl: localRelPath }
          });
          console.log(`  ✓ Updated DB for product ${p.slug} -> ${localRelPath}`);
        } else {
          console.warn(`  ✗ Failed to download: HTTP ${res.status}`);
        }
      } catch (err) {
        console.error(`  ✗ Error downloading ${p.thumbnailUrl}:`, err.message);
      }
    }
  }

  console.log('Done localizing thumbnails!');
}

main().finally(() => prisma.$disconnect());
