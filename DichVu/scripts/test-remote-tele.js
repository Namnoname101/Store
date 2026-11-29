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
const fs = require("fs");

async function main() {
  let sessionString = process.env.TELEGRAM_SESSION || "";
  let apiId = Number(process.env.TELEGRAM_API_ID || 0);
  let apiHash = process.env.TELEGRAM_API_HASH || "";

  if (!sessionString && fs.existsSync("tele-session.json")) {
    const creds = JSON.parse(fs.readFileSync("tele-session.json", "utf-8"));
    sessionString = creds.sessionString;
    apiId = Number(creds.apiId);
    apiHash = creds.apiHash;
  }

  console.log("apiId:", apiId, "apiHash set:", Boolean(apiHash), "session len:", sessionString.length);
  const client = new TelegramClient(new StringSession(sessionString), apiId, apiHash, {
    connectionRetries: 5,
  });

  await client.connect();
  const me = await client.getMe();
  console.log("Connected successfully as:", me.username || me.firstName);
}

main().catch(err => {
  console.error("Fly telegram connect error:", err.message);
  process.exit(1);
});
`;

const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

const res = spawnSync('fly', ['ssh', 'console', '-C', cmd], {
  encoding: 'utf8',
  timeout: 60000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:', res.stdout);
console.log('STDERR:', res.stderr);
