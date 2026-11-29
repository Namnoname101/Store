const { execSync } = require("child_process");

try {
  const res = execSync('grep -rn "!n.includes(\\"meitu\\")" .next/ 2>/dev/null || true').toString();
  console.log("Matching chunks:\n", res);
} catch (e) {
  console.error("Err:", e.message);
}
