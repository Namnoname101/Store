const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const fs = require("fs");
const path = require("path");

async function main() {
  const creds = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../tele-session.json"), "utf-8")
  );

  const client = new TelegramClient(
    new StringSession(creds.sessionString),
    Number(creds.apiId),
    creds.apiHash,
    { connectionRetries: 5 }
  );

  await client.connect();
  console.log("Connected successfully!");

  const dialogs = await client.getDialogs({ limit: 150 });
  console.log(`Retrieved ${dialogs.length} dialogs.`);

  const bots = [];
  const channelsAndGroups = [];

  for (const d of dialogs) {
    const e = d.entity;
    if (!e) continue;

    const title = d.title || e.firstName || e.username || "Unknown";
    const username = e.username ? `@${e.username}` : "(no username)";
    const isBot = Boolean(e.bot);

    if (isBot) {
      bots.push({
        id: e.id ? e.id.toString() : "",
        title: title,
        username: username,
        unreadCount: d.unreadCount,
        lastMessage: d.message ? d.message.message : "",
      });
    } else if (e.className === "Channel" || e.className === "Chat") {
      channelsAndGroups.push({
        id: e.id ? e.id.toString() : "",
        title: title,
        username: username,
        isChannel: Boolean(e.broadcast),
        isGroup: Boolean(e.megagroup || e.className === "Chat"),
        lastMessage: d.message ? d.message.message : "",
      });
    }
  }

  console.log(`\n=== BOTS FOUND (${bots.length}) ===`);
  bots.forEach((b, idx) => {
    console.log(`${idx + 1}. ${b.title} (${b.username})`);
    if (b.lastMessage) {
      const preview = b.lastMessage.slice(0, 100).replace(/\n/g, " ");
      console.log(`   Last msg: ${preview}`);
    }
  });

  console.log(`\n=== CHANNELS & GROUPS (${channelsAndGroups.length}) ===`);
  channelsAndGroups.forEach((c, idx) => {
    console.log(`${idx + 1}. [${c.isChannel ? 'Channel' : 'Group'}] ${c.title} (${c.username})`);
    if (c.lastMessage) {
      const preview = c.lastMessage.slice(0, 100).replace(/\n/g, " ");
      console.log(`   Last msg: ${preview}`);
    }
  });

  await client.disconnect();
}

main().catch(console.error);
