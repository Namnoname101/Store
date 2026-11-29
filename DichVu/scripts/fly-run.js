const fs = require('fs');
const { spawnSync } = require('child_process');

const env = fs.readFileSync('.env', 'utf8');
const match = env.match(/FLY_API_TOKEN=["']?(.*?)["']?(\r?\n|$)/);
if (match) {
  process.env.FLY_API_TOKEN = match[1].trim();
  process.env.FLY_ACCESS_TOKEN = match[1].trim();
}

const args = process.argv.slice(2);
const res = spawnSync('fly', args, { encoding: 'utf8', env: process.env });
if (res.stdout) console.log(res.stdout);
if (res.stderr) console.error(res.stderr);
