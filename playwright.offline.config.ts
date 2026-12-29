import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "offline-new.spec.ts",
  timeout: 60000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4179",
    headless: true,
  },
  webServer: {
    command: "node scripts/serve-dist.mjs",
    url: "http://127.0.0.1:4179",
    reuseExistingServer: false,
    timeout: 30000,
  },
});
