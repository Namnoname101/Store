async function main() {
  const res = await fetch("https://daitruong-store.fly.dev/");
  const html = await res.text();
  console.log("Response status:", res.status);
  console.log("Contains capcut-pro-7-ngay:", html.includes("capcut-pro-7-ngay"));
  console.log("Contains 7 Ngày:", html.includes("7 Ngày"));
  console.log("Contains CapCut:", html.includes("CapCut"));

  // Also check product page directly:
  const productRes = await fetch("https://daitruong-store.fly.dev/products/capcut-pro-7-ngay");
  console.log("Product page status /products/capcut-pro-7-ngay:", productRes.status);
}
main().catch(console.error);
