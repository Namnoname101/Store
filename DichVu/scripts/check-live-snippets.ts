async function checkLiveSnippets() {
  const pages = [
    "https://daitruongstore.fly.dev",
    "https://daitruongstore.fly.dev/huong-dan/codex",
    "https://daitruongstore.fly.dev/huong-dan/api-claude",
  ];

  for (const url of pages) {
    const res = await fetch(url);
    const html = await res.text();
    console.log(`\n================== ${url} ==================`);
    const regex = /(.{0,60}(?:modelapi|genzshop|gwai).{0,60})/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      console.log(`[MATCH]: ...${match[1]}...`);
    }
  }
}
checkLiveSnippets();
