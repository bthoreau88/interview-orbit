import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { serviceWorker } from "./build-tools/serviceWorkerPlugin";

export default defineConfig({
  // GitHub Pages serves the app from /interview-orbit/ (BTHOR-15); local dev and tests use "/".
  base: process.env.VITE_BASE ?? "/",
  plugins: [react(), serviceWorker()], // serviceWorker: offline app shell (BTHOR-14)
  // Local API (api/InterviewOrbit.Api, http profile). Same-origin /api keeps the browser free of CORS setup.
  server: { proxy: { "/api": "http://localhost:5110" } },
  preview: { proxy: { "/api": "http://localhost:5110" } },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
  },
});
