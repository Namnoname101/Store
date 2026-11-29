async function fetchDoc(name, url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    console.log(`[${res.status}] ${name} (${url})`);
    const text = await res.text();
    console.log(`Length: ${text.length}`);
    console.log(`Preview:`, text.slice(0, 500));
    
    // Look for swagger json urls or api endpoints
    const swaggerJsonMatch = text.match(/url:\s*["']([^"']+\.json)["']/i) || text.match(/\/api[^\s"']+/gi);
    if (swaggerJsonMatch) {
      console.log(`Found API patterns in ${name}:`, swaggerJsonMatch.slice(0, 10));
    }
  } catch (e) {
    console.error(`Error ${name}:`, e.message);
  }
}

async function main() {
  await fetchDoc('Canboso Swagger', 'https://canboso.com/api/swagger');
  await fetchDoc('Canboso Swagger JSON', 'https://canboso.com/api/swagger/v1/swagger.json');
  await fetchDoc('Canboso OpenAPI', 'https://canboso.com/api/swagger-json');
  await fetchDoc('Dbot Doc', 'https://dbot.pro.vn/tich-hop-api');
  await fetchDoc('KhoMMO Doc', 'https://api.khommo.vn/docs/partner');
}

main();
