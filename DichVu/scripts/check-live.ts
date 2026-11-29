async function checkLiveSite() {
  const pages = [
    "https://daitruongstore.fly.dev",
    "https://daitruongstore.fly.dev/products/codex-credit-10usd",
    "https://daitruongstore.fly.dev/huong-dan/codex",
    "https://daitruongstore.fly.dev/huong-dan/api-claude",
  ];

  for (const url of pages) {
    try {
      const res = await fetch(url);
      const html = await res.text();
      const matchesModel = (html.match(/modelapi/gi) || []).length;
      const matchesGenz = (html.match(/genzshop/gi) || []).length;
      const matchesGwai = (html.match(/gwai/gi) || []).length;
      console.log(`URL: ${url} -> modelapi: ${matchesModel}, genzshop: ${matchesGenz}, gwai: ${matchesGwai}`);
      if (matchesModel > 0 || matchesGenz > 0 || matchesGwai > 0) {
        // extract snippets where it matches
        const lines = html.split('\n');
        lines.forEach((l, i) => {
          if (/modelapi|genzshop|gwai/i.test(l)) {
            console.log(`  Line ${i+1}: ${l.trim().substring(0, 150)}`);
          }
        });
      }
    } catch (e) {
      console.error(e);
    }
  }
}
checkLiveSite();
