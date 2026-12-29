import { defineConfig } from "@playwright/test";

const baseURL = process.env.WARROOM_URL || "http://127.0.0.1:8787";

export default defineConfig({
  testDir: "tests/e2e",
  testIgnore: "offline-new.spec.ts",
  timeout: 60000,
  retries: 0,
  use: {
    baseURL,
    headless: true,
  },
  webServer: process.env.WARROOM_URL
    ? undefined
    : {
        command: "npx vite build && npx tsx src/server/index.ts",
        url: "http://127.0.0.1:8787",
        reuseExistingServer: true,
        timeout: 30000,
      },
});
