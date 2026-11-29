const fs = require('fs');
const path = require('path');

const urls = [
  "https://genzshop.vn/assets/images/products/product_1787638243_e841fb78.png",
  "https://genzshop.vn/assets/images/products/product_1787638239_4581ea3c.png",
  "https://genzshop.vn/assets/images/products/product_1787638249_4d06fb88.png",
  "https://genzshop.vn/assets/images/products/product_1787638234_863b284a.png",
  "https://genzshop.vn/assets/images/products/product_1787638230_52272f23.png"
];

async function download() {
  const dir = path.join(process.cwd(), 'public', 'images', 'products');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  for (const url of urls) {
    const filename = path.basename(url);
    const dest = path.join(dir, filename);
    console.log(`Downloading ${filename}...`);
    try {
      const res = await fetch(url);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(dest, buf);
        console.log(`  ✓ Saved ${filename} (${buf.length} bytes)`);
      } else {
        console.warn(`  ✗ Failed: HTTP ${res.status}`);
      }
    } catch (e) {
      console.error(`  ✗ Error: ${e.message}`);
    }
  }
}

download();
