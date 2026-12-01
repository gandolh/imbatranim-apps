import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import { defineConfig } from "@playwright/test";

export const E2E_DIR = join(tmpdir(), "imbatranim-apps-e2e");
export const STATE_FILE = join(E2E_DIR, "session.json");

const phone = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

export default defineConfig({
  testDir: ".",
  outputDir: join(E2E_DIR, "results"),
  globalSetup: "./globalSetup.ts",
  globalTeardown: "./globalTeardown.ts",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120_000,
  reporter: "list",
  use: {
    baseURL: env.DESKTOP_URL ?? "http://localhost:5173",
    storageState: STATE_FILE,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    { name: "desktop-1280", use: { viewport: { width: 1280, height: 800 } } },
    { name: "desktop-1024", testMatch: "measure.spec.ts", use: { viewport: { width: 1024, height: 768 } } },
    { name: "tablet-768", testMatch: "measure.spec.ts", use: { viewport: { width: 768, height: 1024 } } },
    { name: "phone-390", use: { viewport: { width: 390, height: 844 }, ...phone } },
    { name: "phone-360", use: { viewport: { width: 360, height: 800 }, ...phone } },
  ],
});
