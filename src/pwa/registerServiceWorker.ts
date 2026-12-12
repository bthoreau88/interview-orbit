/**
 * Registers the service worker in production builds only (BTHOR-14). In dev, Vite serves files that change on every
 * save, and a cache in front of them would hide edits.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    // BASE_URL is "/interview-orbit/" on GitHub Pages and "/" locally, so the worker's scope matches the app.
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((err: unknown) => {
      // Offline support is a bonus; the app still works without it.
      console.warn("Service worker registration failed", err);
    });
  });
}
