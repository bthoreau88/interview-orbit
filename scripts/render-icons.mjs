// Renders public/icons/icon.svg to the PNG sizes the web manifest and iOS need (BTHOR-14).
// Run after changing the SVG:  node scripts/render-icons.mjs
// Uses the Playwright Chromium already installed for the e2e tests (PW_CHROMIUM_PATH works here too).
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const svg = await readFile(new URL("../public/icons/icon.svg", import.meta.url), "utf8");
const sizes = [
  { file: "icon-192.png", size: 192 },
  { file: "icon-512.png", size: 512 },
  { file: "apple-touch-icon.png", size: 180 },
];

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const page = await browser.newPage();
for (const { file, size } of sizes) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  await page.screenshot({ path: fileURLToPath(new URL(`../public/icons/${file}`, import.meta.url)) });
  console.log(`public/icons/${file}`);
}
await browser.close();
