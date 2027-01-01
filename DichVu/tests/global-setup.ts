import { execSync } from "child_process";
import path from "path";

export default function globalSetup() {
  const testDbPath = path.resolve(process.cwd(), "prisma", "test.db");
  const testDbUrl = `file:${testDbPath.replace(/\\/g, "/")}`;
  process.env.DATABASE_URL = testDbUrl;

  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: testDbUrl,
    },
  });
}
