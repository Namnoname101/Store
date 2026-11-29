const fs = require("fs");
const { spawnSync } = require("child_process");

let token = "";
if (fs.existsSync(".env")) {
  const envContent = fs.readFileSync(".env", "utf8");
  const match = envContent.match(/FLY_API_TOKEN\s*=\s*["']?(.*?)["']?(\r?\n|$)/);
  if (match) token = match[1].trim();
}
if (!token && fs.existsSync("C:/Users/lehop/.fly/config.yml")) {
  const yaml = fs.readFileSync("C:/Users/lehop/.fly/config.yml", "utf8");
  token = yaml.match(/access_token:\s*(.+)/)[1].trim();
}

// Script to execute on Fly remote
const scriptPath = process.argv[2] || "prisma/seed-xoainon.js";
console.log(`Executing ${scriptPath} on Fly remote machine...`);

const remoteScript = fs.readFileSync(scriptPath, "utf8");
const b64 = Buffer.from(remoteScript).toString("base64");
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

const res = spawnSync("fly.exe", ["ssh", "console", "-C", cmd], {
  env: { ...process.env, FLY_API_TOKEN: token, FLY_ACCESS_TOKEN: token },
  encoding: "utf8",
  timeout: 60000,
});

if (res.error) {
  console.error("Error:", res.error);
}
console.log("STDOUT:\n", res.stdout);
console.log("STDERR:\n", res.stderr);
