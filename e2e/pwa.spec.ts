import { expect, test } from "@playwright/test";

// BTHOR-14: the production build is an installable app that opens without a connection after the first visit.

test("the manifest has what browsers need to offer Install", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();

  const res = await request.get(href!);
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest.name).toBe("Interview Orbit");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBeTruthy();
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons) {
    expect((await request.get(new URL(icon.src, res.url()).toString())).ok(), icon.src).toBe(true);
  }
});

test("after one visit the app opens offline, on the home page and on a deep link", async ({ page, context }) => {
  await page.goto("/");
  // Wait until the service worker has installed the app shell and taken control of this page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
    }
  });

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Practice one answer" })).toBeVisible();

    await page.goto("/practice");
    await expect(page.getByRole("heading", { name: "Choose a question" })).toBeVisible();

    // Transcription is never answered from the cache: offline, the API call fails instead of faking a result.
    const apiStatus = await page.evaluate(() =>
      fetch("/api/transcriptions", { method: "POST" }).then((r) => r.status, () => "network-error"),
    );
    expect(apiStatus).toBe("network-error");
  } finally {
    await context.setOffline(false);
  }
});
