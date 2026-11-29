const fs = require('fs');
const { spawnSync } = require('child_process');

const envContent = fs.readFileSync('.env', 'utf8');
const match = envContent.match(/FLY_API_TOKEN=["']?(.*?)["']?(\r?\n|$)/);
if (match) {
  process.env.FLY_API_TOKEN = match[1].trim();
  process.env.FLY_ACCESS_TOKEN = match[1].trim();
}

const remoteScript = `
const { TelegramClient, sessions } = require("telegram");
const { StringSession } = sessions;

async function main() {
  const sessionString = process.env.TELEGRAM_USER_SESSION || "";
  const apiId = Number(process.env.TELEGRAM_API_ID || 0);
  const apiHash = process.env.TELEGRAM_API_HASH || "";

  console.log("apiId:", apiId, "apiHash:", apiHash.slice(0, 5) + "...", "session len:", sessionString.length);
  const client = new TelegramClient(new StringSession(sessionString), apiId, apiHash, {
    connectionRetries: 3,
  });

  await client.connect();
  const me = await client.getMe();
  console.log("SUCCESS! Connected as:", me.username || me.firstName, "ID:", me.id.toString());
  await client.disconnect();
}

main().catch(err => {
  console.error("Connect error:", err.message);
  process.exit(1);
});
`;

const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

const res = spawnSync('fly', ['ssh', 'console', '-C', cmd, '-a', 'daitruongstore'], {
  encoding: 'utf8',
  timeout: 60000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:', res.stdout);
console.log('STDERR:', res.stderr);
