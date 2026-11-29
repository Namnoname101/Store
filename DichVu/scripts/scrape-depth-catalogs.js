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

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function dumpButtons(msg) {
  const res = [];
  if (msg?.replyMarkup && msg.replyMarkup.rows) {
    for (const row of msg.replyMarkup.rows) {
      for (const btn of row.buttons) {
        const dataStr = btn.data ? Buffer.from(btn.data).toString("utf-8") : (btn.url || "");
        res.push({ text: btn.text, data: dataStr });
      }
    }
  }
  return res;
}

async function scrapeDKey(client) {
  console.log("=== DKEY SHOP ===");
  await client.sendMessage("dkeyshop_bot", { message: "/products" });
  await sleep(2500);
  const msgs = await client.getMessages("dkeyshop_bot", { limit: 3 });
  console.log("Text:", msgs[0]?.text);
  console.log("Buttons:", dumpButtons(msgs[0]));
}

async function scrapeHXN(client) {
  console.log("=== SHOP HXN ===");
  await client.sendMessage("ShopHXN_bot", { message: "/products" });
  await sleep(2500);
  const msgs = await client.getMessages("ShopHXN_bot", { limit: 3 });
  console.log("Text:", msgs[0]?.text);
  console.log("Buttons:", dumpButtons(msgs[0]));
}

async function scrapeDShop(client) {
  console.log("=== DSHOP MMO ===");
  await client.sendMessage("mmo_dshop_bot", { message: "/start" });
  await sleep(2000);
  let msgs = await client.getMessages("mmo_dshop_bot", { limit: 1 });
  let msg = msgs[0];
  if (msg?.replyMarkup) {
    for (const row of msg.replyMarkup.rows) {
      for (const btn of row.buttons) {
        const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
        if (d === "buy") {
          await msg.click({ data: btn.data });
          await sleep(2500);
          const subMsgs = await client.getMessages("mmo_dshop_bot", { limit: 1 });
          console.log("DShop Categories/Products Text:", subMsgs[0]?.text);
          console.log("DShop Buttons:", dumpButtons(subMsgs[0]));
          break;
        }
      }
    }
  }
}

async function scrapeNghienTrick(client) {
  console.log("=== NGHIEN TRICK SHOP ===");
  await client.sendMessage("nghientrickshop_bot", { message: "/start" });
  await sleep(2000);
  let msgs = await client.getMessages("nghientrickshop_bot", { limit: 1 });
  let msg = msgs[0];
  if (msg?.replyMarkup) {
    for (const row of msg.replyMarkup.rows) {
      for (const btn of row.buttons) {
        const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
        if (d === "menu_shop") {
          await msg.click({ data: btn.data });
          await sleep(2500);
          const subMsgs = await client.getMessages("nghientrickshop_bot", { limit: 1 });
          console.log("NghienTrick Text:", subMsgs[0]?.text);
          console.log("NghienTrick Buttons:", dumpButtons(subMsgs[0]));
          break;
        }
      }
    }
  }
}

async function scrapeKhoMMO(client) {
  console.log("=== KHO MMO ===");
  await client.sendMessage("KhoMMO_Market_bot", { message: "/start" });
  await sleep(2000);
  let msgs = await client.getMessages("KhoMMO_Market_bot", { limit: 1 });
  let msg = msgs[0];
  if (msg?.replyMarkup) {
    for (const row of msg.replyMarkup.rows) {
      for (const btn of row.buttons) {
        const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
        if (d === "b:4" || btn.text.includes("Cửa hàng")) {
          await msg.click({ data: btn.data });
          await sleep(2500);
          const subMsgs = await client.getMessages("KhoMMO_Market_bot", { limit: 1 });
          console.log("KhoMMO Text:", subMsgs[0]?.text);
          console.log("KhoMMO Buttons:", dumpButtons(subMsgs[0]));
          break;
        }
      }
    }
  }
}

async function scrapeChoDauMoi(client) {
  console.log("=== CHO DAU MOI ===");
  await client.sendMessage("chodaumoi_bot", { message: "/menu" });
  await sleep(2500);
  const msgs = await client.getMessages("chodaumoi_bot", { limit: 2 });
  console.log("ChoDauMoi Text:", msgs[0]?.text);
  console.log("ChoDauMoi Buttons:", dumpButtons(msgs[0]));
}

async function scrapeShopMMOCSA(client) {
  console.log("=== SHOP MMO CSA ===");
  await client.sendMessage("shopmmocsa_bot", { message: "/start" });
  await sleep(2000);
  let msgs = await client.getMessages("shopmmocsa_bot", { limit: 1 });
  let msg = msgs[0];
  if (msg?.replyMarkup) {
    for (const row of msg.replyMarkup.rows) {
      for (const btn of row.buttons) {
        const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
        if (d === "browse_products" || btn.text.includes("Sản phẩm")) {
          await msg.click({ data: btn.data });
          await sleep(2500);
          const subMsgs = await client.getMessages("shopmmocsa_bot", { limit: 1 });
          console.log("ShopMMOCSA Text:", subMsgs[0]?.text);
          console.log("ShopMMOCSA Buttons:", dumpButtons(subMsgs[0]));
          break;
        }
      }
    }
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

  await scrapeDKey(client);
  await scrapeHXN(client);
  await scrapeDShop(client);
  await scrapeNghienTrick(client);
  await scrapeKhoMMO(client);
  await scrapeChoDauMoi(client);
  await scrapeShopMMOCSA(client);

  await client.disconnect();
}

main().catch(console.error);
`;

const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

const res = spawnSync('fly', ['ssh', 'console', '-C', cmd, '-a', 'daitruongstore'], {
  encoding: 'utf8',
  timeout: 120000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:');
console.log(res.stdout);
if (res.stderr) console.error('STDERR:', res.stderr);
