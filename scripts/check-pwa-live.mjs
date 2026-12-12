// Checks the LIVE site is installable and opens offline (BTHOR-14 evidence).
// Lighthouse 12 removed its PWA category, so this asks Chrome directly (Page.getInstallabilityErrors, the
// same check DevTools > Application > Manifest shows). A persistent profile is used because incognito can't install.
// Usage: node scripts/check-pwa-live.mjs <screenshot.png> <profile-dir>
import { chromium } from "@playwright/test";
const URL_ = "https://bthoreau88.github.io/interview-orbit/";
const context = await chromium.launchPersistentContext(process.argv[3], { executablePath: process.env.PW_CHROMIUM_PATH || undefined, viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto(URL_, { waitUntil: "networkidle" });
const sw = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
  return { scope: reg.scope, script: reg.active?.scriptURL, controlled: !!navigator.serviceWorker.controller };
});
const cdp = await context.newCDPSession(page);
const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
const manifest = await cdp.send("Page.getAppManifest");
const cache = await page.evaluate(async () => { const k = await caches.keys(); const c = await caches.open(k[0]); return { name: k[0], entries: (await c.keys()).length }; });
await context.setOffline(true);
await page.reload();
const offlineHeading = await page.getByRole("heading", { name: "Practice one answer" }).textContent({ timeout: 10000 });
await page.screenshot({ path: process.argv[2] });
await context.setOffline(false);
console.log(JSON.stringify({ checkedAt: new Date().toISOString(), url: URL_, chromium: context.browser()?.version() ?? "persistent profile", installabilityErrors, manifestUrl: manifest.url, manifestErrors: manifest.errors, serviceWorker: sw, cache, offlineReload: { heading: offlineHeading } }, null, 2));
await context.close();
