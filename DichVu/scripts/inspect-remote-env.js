const { execSync } = require("child_process");

try {
  const pwd = execSync("pwd").toString().trim();
  console.log("PWD:", pwd);
  const files = execSync("ls -la").toString();
  console.log("FILES:\n", files);
} catch (e) {
  console.error("Err:", e.message);
}
