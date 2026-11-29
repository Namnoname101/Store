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

const BOTS_TO_CHECK = [
  "shopxoainon_bot",
  "dkeyshop_bot",
  "mmo_dshop_bot",
  "nghientrickshop_bot",
  "toki_shopmmo_bot",
  "ShopHXN_bot",
  "KhoMMO_Market_bot",
  "chodaumoi_bot",
  "timecloudorderbot",
  "shopmmocsa_bot"
];

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function inspectBot(client, botUsername) {
  console.log("\\n========================================");
  console.log("INSPECTING BOT: @" + botUsername);
  console.log("========================================");

  try {
    // Send /buy first, if no buttons or reply, send /start
    await client.sendMessage(botUsername, { message: "/buy" });
    await sleep(2500);

    let msgs = await client.getMessages(botUsername, { limit: 2 });
    let msg = msgs[0];
    let text = msg?.text || "";

    if (!msg?.replyMarkup && !text.includes("giá") && !text.includes("VND") && !text.includes("đ")) {
      await client.sendMessage(botUsername, { message: "/start" });
      await sleep(2500);
      msgs = await client.getMessages(botUsername, { limit: 2 });
      msg = msgs[0];
      text = msg?.text || "";
    }

    console.log("Latest message text preview:", text.slice(0, 300));

    if (msg?.replyMarkup && msg.replyMarkup.rows) {
      console.log("Found " + msg.replyMarkup.rows.length + " button rows:");
      for (const row of msg.replyMarkup.rows) {
        for (const btn of row.buttons) {
          const dataStr = btn.data ? Buffer.from(btn.data).toString("utf-8") : (btn.url || "");
          console.log("  [BTN] text: \\"" + btn.text + "\\" | data: \\"" + dataStr + "\\"");
        }
      }
    } else {
      console.log("No inline buttons found in latest message.");
    }
  } catch (err) {
    console.error("Error inspecting @" + botUsername + ":", err.message);
  }
}

async function main() {
  const sessionString = process.env.TELEGRAM_USER_SESSION || "";
  const apiId = Number(process.env.TELEGRAM_API_ID || 0);
  const apiHash = process.env.TELEGRAM_API_HASH || "";

  const client = new TelegramClient(new StringSession(sessionString), apiId, apiHash, {
    connectionRetries: 3,
  });

  await client.connect();
  console.log("Connected to Telegram!");

  for (const bot of BOTS_TO_CHECK) {
    await inspectBot(client, bot);
    await sleep(1500);
  }

  await client.disconnect();
}

main().catch(console.error);
`;

const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

console.log("Sending catalog scrape command to Fly.io...");
const res = spawnSync('fly', ['ssh', 'console', '-C', cmd, '-a', 'daitruongstore'], {
  encoding: 'utf8',
  timeout: 120000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:');
console.log(res.stdout);
if (res.stderr) console.error('STDERR:', res.stderr);
