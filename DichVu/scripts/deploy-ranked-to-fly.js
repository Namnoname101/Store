const fs = require('fs');
const { spawnSync } = require('child_process');

const envContent = fs.readFileSync('.env', 'utf8');
const match = envContent.match(/FLY_API_TOKEN=["']?(.*?)["']?(\r?\n|$)/);
if (match) {
  process.env.FLY_API_TOKEN = match[1].trim();
  process.env.FLY_ACCESS_TOKEN = match[1].trim();
}

const remoteScript = fs.readFileSync('scripts/sync-all-ranked-suppliers.js', 'utf8');
const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

console.log("Executing sync-all-ranked-suppliers.js on Fly.io...");
const res = spawnSync('fly', ['ssh', 'console', '-C', cmd, '-a', 'daitruongstore'], {
  encoding: 'utf8',
  timeout: 60000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:', res.stdout);
console.log('STDERR:', res.stderr);
