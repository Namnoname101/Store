const fs = require('fs');

async function parseDocs() {
  // 1. Canboso
  const canbosoRes = await fetch('https://canboso.com/api/swagger');
  const canbosoHtml = await canbosoRes.text();
  console.log('=== Canboso HTML ===');
  console.log(canbosoHtml);

  // 2. Dbot
  const dbotRes = await fetch('https://dbot.pro.vn/tich-hop-api');
  const dbotHtml = await dbotRes.text();
  fs.writeFileSync('scripts/dbot-doc.html', dbotHtml);
  console.log('\nSaved scripts/dbot-doc.html (' + dbotHtml.length + ' bytes)');

  // 3. KhoMMO
  const khommoRes = await fetch('https://api.khommo.vn/docs/partner');
  const khommoHtml = await khommoRes.text();
  fs.writeFileSync('scripts/khommo-doc.html', khommoHtml);
  console.log('Saved scripts/khommo-doc.html (' + khommoHtml.length + ' bytes)');
}

parseDocs();
