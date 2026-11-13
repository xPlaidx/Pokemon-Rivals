import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: process.env.RIVALS_TEST_URL || "http://127.0.0.1:5173",
    headless: true,
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
  },
  reporter: "list",
  outputDir: "../../work/browser-results",
});
