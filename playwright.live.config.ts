import { defineConfig } from "@playwright/test";

/**
 * Smoke test against the deployed site (BTHOR-15):  LIVE_URL=https://.../ npx playwright test -c playwright.live.config.ts
 * Uses the same fake microphone as the main suite; nothing is started locally.
 */
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "e2e",
  testMatch: "smoke.live.spec.ts",
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: process.env.LIVE_URL ?? "https://bthoreau88.github.io/interview-orbit/",
    launchOptions: {
      executablePath,
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
  },
  projects: [{ name: "live-desktop", use: { viewport: { width: 1280, height: 800 } } }],
});
