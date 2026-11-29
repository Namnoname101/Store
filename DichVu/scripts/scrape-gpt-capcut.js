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

async function scrapeDKeySub(client, catName, catData) {
  console.log("=== DKEY: " + catName + " ===");
  try {
    await client.sendMessage("dkeyshop_bot", { message: "/products" });
    await sleep(2000);
    let msgs = await client.getMessages("dkeyshop_bot", { limit: 1 });
    let msg = msgs[0];
    if (msg?.replyMarkup) {
      for (const row of msg.replyMarkup.rows) {
        for (const btn of row.buttons) {
          const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
          if (d === catData || btn.text.toLowerCase().includes(catName.toLowerCase())) {
            await msg.click({ data: btn.data });
            await sleep(2500);
            const subMsgs = await client.getMessages("dkeyshop_bot", { limit: 1 });
            console.log("DKey " + catName + " products:", dumpButtons(subMsgs[0]));
            return;
          }
        }
      }
    }
  } catch (e) {
    console.error("DKey sub error:", e.message);
  }
}

async function scrapeHXNSub(client, catName, catData) {
  console.log("=== HXN: " + catName + " ===");
  try {
    await client.sendMessage("ShopHXN_bot", { message: "/products" });
    await sleep(2000);
    let msgs = await client.getMessages("ShopHXN_bot", { limit: 1 });
    let msg = msgs[0];
    if (msg?.replyMarkup) {
      for (const row of msg.replyMarkup.rows) {
        for (const btn of row.buttons) {
          const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
          if (d === catData || btn.text.toLowerCase().includes(catName.toLowerCase())) {
            await msg.click({ data: btn.data });
            await sleep(2500);
            const subMsgs = await client.getMessages("ShopHXN_bot", { limit: 1 });
            console.log("HXN " + catName + " products:", dumpButtons(subMsgs[0]));
            return;
          }
        }
      }
    }
  } catch (e) {
    console.error("HXN sub error:", e.message);
  }
}

async function scrapeKhoMMOSub(client, catName, catData) {
  console.log("=== KHO MMO: " + catName + " ===");
  try {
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
            break;
          }
        }
      }
    }
    msgs = await client.getMessages("KhoMMO_Market_bot", { limit: 1 });
    msg = msgs[0];
    if (msg?.replyMarkup) {
      for (const row of msg.replyMarkup.rows) {
        for (const btn of row.buttons) {
          const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
          if (d === catData || btn.text.toLowerCase().includes(catName.toLowerCase())) {
            await msg.click({ data: btn.data });
            await sleep(2500);
            const subMsgs = await client.getMessages("KhoMMO_Market_bot", { limit: 1 });
            console.log("KhoMMO " + catName + " products:", dumpButtons(subMsgs[0]));
            return;
          }
        }
      }
    }
  } catch (e) {
    console.error("KhoMMO sub error:", e.message);
  }
}

async function scrapeChoDauMoiSub(client, catName, catData) {
  console.log("=== CHO DAU MOI: " + catName + " ===");
  try {
    await client.sendMessage("chodaumoi_bot", { message: "/menu" });
    await sleep(2000);
    let msgs = await client.getMessages("chodaumoi_bot", { limit: 1 });
    let msg = msgs[0];
    if (msg?.replyMarkup) {
      for (const row of msg.replyMarkup.rows) {
        for (const btn of row.buttons) {
          const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
          if (d === catData || btn.text.toLowerCase().includes(catName.toLowerCase())) {
            await msg.click({ data: btn.data });
            await sleep(2500);
            const subMsgs = await client.getMessages("chodaumoi_bot", { limit: 1 });
            console.log("ChoDauMoi " + catName + " products:", dumpButtons(subMsgs[0]));
            return;
          }
        }
      }
    }
  } catch (e) {
    console.error("ChoDauMoi sub error:", e.message);
  }
}

async function scrapeShopMMOCSASub(client, catName, catData) {
  console.log("=== SHOP MMO CSA: " + catName + " ===");
  try {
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
            break;
          }
        }
      }
    }
    msgs = await client.getMessages("shopmmocsa_bot", { limit: 1 });
    msg = msgs[0];
    if (msg?.replyMarkup) {
      for (const row of msg.replyMarkup.rows) {
        for (const btn of row.buttons) {
          const d = btn.data ? Buffer.from(btn.data).toString("utf-8") : "";
          if (d === catData || btn.text.toLowerCase().includes(catName.toLowerCase())) {
            await msg.click({ data: btn.data });
            await sleep(2500);
            const subMsgs = await client.getMessages("shopmmocsa_bot", { limit: 1 });
            console.log("ShopMMOCSA " + catName + " products:", dumpButtons(subMsgs[0]));
            return;
          }
        }
      }
    }
  } catch (e) {
    console.error("ShopMMOCSA sub error:", e.message);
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

  // ChatGPT
  await scrapeDKeySub(client, "ChatGPT", "products_category::d7b2a409b7ed08d2");
  await scrapeHXNSub(client, "ChatGPT", "products_category::c23a2c23ef7ec1ea");
  await scrapeKhoMMOSub(client, "ChatGPT", "a:sc:1");
  await scrapeChoDauMoiSub(client, "ChatGPT", "category|ChatGPT");
  await scrapeShopMMOCSASub(client, "ChatGPT", "prodcat_2_0");

  // CapCut
  await scrapeDKeySub(client, "Capcut", "products_category::e9a30951852e98a2");
  await scrapeHXNSub(client, "Capcut", "products_category::03dc4451c178cbfa");
  await scrapeKhoMMOSub(client, "Capcut Pro", "a:sc:3");
  await scrapeChoDauMoiSub(client, "CapCut Pro", "category|CapCut");
  await scrapeShopMMOCSASub(client, "CapCut", "prodcat_1_0");

  await client.disconnect();
}

main().catch(console.error);
`;

const b64 = Buffer.from(remoteScript).toString('base64');
const cmd = `sh -c "echo ${b64} | base64 -d | node"`;

const res = spawnSync('fly', ['ssh', 'console', '-C', cmd, '-a', 'daitruongstore'], {
  encoding: 'utf8',
  timeout: 180000,
  env: process.env,
});

if (res.error) console.error('Error:', res.error);
console.log('STDOUT:');
console.log(res.stdout);
if (res.stderr) console.error('STDERR:', res.stderr);
