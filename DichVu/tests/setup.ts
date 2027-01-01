// Global test setup for Vitest
// Ensures tests NEVER touch prisma/dev.db or send real Telegram notifications / call external supplier bots
import path from "path";

(process.env as Record<string, string | undefined>).NODE_ENV = "test";
(process.env as Record<string, string | undefined>).VITEST = "true";

const testDbPath = path.resolve(process.cwd(), "prisma", "test.db").replace(/\\/g, "/");
process.env.DATABASE_URL = `file:${testDbPath}`;

// Clear Telegram credentials from test environment to guarantee isolation
delete process.env.TELEGRAM_ADMIN_CHAT_ID;
delete process.env.TELEGRAM_CHAT_ID;
delete process.env.TELEGRAM_ASSISTANT_BOT_TOKEN;
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_USER_SESSION;
