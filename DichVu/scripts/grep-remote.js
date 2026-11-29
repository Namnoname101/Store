const { execSync } = require("child_process");

try {
  const res = execSync('grep -rn "meitu" .next/server/ 2>/dev/null || true').toString();
  console.log("Grep meitu result:\n", res);
} catch (e) {
  console.error("Err:", e.message);
}
