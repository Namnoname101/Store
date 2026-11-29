const fs = require('fs');

async function main() {
  const res = await fetch('https://canboso.com/api/swagger-ui-init.js');
  const js = await res.text();
  console.log('=== Canboso Swagger Init JS ===');
  console.log(js.slice(0, 1000));
  fs.writeFileSync('scripts/canboso-swagger.js', js);
}

main();
