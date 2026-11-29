const fs = require('fs');

async function main() {
  // 1. Save Canboso swagger
  const res = await fetch('https://canboso.com/api/swagger/swagger.json');
  const spec = await res.json();
  fs.writeFileSync('scripts/canboso-swagger.json', JSON.stringify(spec, null, 2));
  console.log('Canboso Title:', spec.info.title, 'version:', spec.info.version);
  console.log('Canboso Servers:', spec.servers);
  console.log('Canboso Endpoints:', Object.keys(spec.paths));

  // 2. Extract Dbot text
  const dbotHtml = fs.readFileSync('scripts/dbot-doc.html', 'utf8');
  // strip tags
  const dbotText = dbotHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  fs.writeFileSync('scripts/dbot-text.txt', dbotText);
  console.log('\nDbot summary:', dbotText.slice(0, 500));

  // 3. Extract KhoMMO text
  const khommoHtml = fs.readFileSync('scripts/khommo-doc.html', 'utf8');
  const khommoText = khommoHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  fs.writeFileSync('scripts/khommo-text.txt', khommoText);
  console.log('\nKhoMMO summary:', khommoText.slice(0, 500));
}

main();
