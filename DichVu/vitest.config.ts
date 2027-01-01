import { defineConfig } from "vitest/config";
import path from "path";

const testDbPath = path.resolve(__dirname, "prisma", "test.db").replace(/\\/g, "/");

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    fileParallelism: false,
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/setup.ts"],
    env: {
      DATABASE_URL: `file:${testDbPath}`,
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
