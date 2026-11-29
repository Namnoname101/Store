const fs = require('fs');

function inspectDbot() {
  console.log('=== DBOT (Cho Dau Moi) ===');
  const html = fs.readFileSync('scripts/dbot-doc.html', 'utf8');
  const codeBlocks = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/gi) || [];
  codeBlocks.forEach((b, i) => {
    const clean = b.replace(/<[^>]+>/g, '').trim();
    console.log(`[Block ${i + 1}]`);
    console.log(clean);
  });
}

function inspectKhoMMO() {
  console.log('\n=== KhoMMO ===');
  const html = fs.readFileSync('scripts/khommo-doc.html', 'utf8');
  const codeBlocks = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/gi) || [];
  codeBlocks.forEach((b, i) => {
    const clean = b.replace(/<[^>]+>/g, '').trim();
    console.log(`[KhoMMO Block ${i + 1}]`);
    console.log(clean);
  });
}

inspectDbot();
inspectKhoMMO();
