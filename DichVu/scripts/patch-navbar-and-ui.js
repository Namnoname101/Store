const fs = require('fs');

// 1. Update Footer.tsx
let footer = fs.readFileSync('src/components/Footer.tsx', 'utf8');
footer = footer.replace(/py-0\.2/g, 'py-0.5');
fs.writeFileSync('src/components/Footer.tsx', footer, 'utf8');
console.log('Footer.tsx updated');

// 2. Update CatalogExplorer.tsx
let cat = fs.readFileSync('src/components/CatalogExplorer.tsx', 'utf8');
cat = cat.replace(/py-0\.2/g, 'py-0.5');
fs.writeFileSync('src/components/CatalogExplorer.tsx', cat, 'utf8');
console.log('CatalogExplorer.tsx updated');

// 3. Update LiveOrderTicker.tsx padding
let ticker = fs.readFileSync('src/components/LiveOrderTicker.tsx', 'utf8');
ticker = ticker.replace(
  'max-w-7xl mx-auto px-3 sm:px-4 flex items-center gap-3',
  'max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 flex items-center gap-2.5 sm:gap-3'
);
fs.writeFileSync('src/components/LiveOrderTicker.tsx', ticker, 'utf8');
console.log('LiveOrderTicker.tsx updated');

// 4. Update CartDrawer.tsx z-index
let drawer = fs.readFileSync('src/components/CartDrawer.tsx', 'utf8');
drawer = drawer.replace('fixed inset-0 z-50 flex', 'fixed inset-0 z-[60] flex');
fs.writeFileSync('src/components/CartDrawer.tsx', drawer, 'utf8');
console.log('CartDrawer.tsx z-index updated');
