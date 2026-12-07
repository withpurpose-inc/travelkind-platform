// Browser tests of the app as its image runs it (docs/08 §1): `pnpm test:browser`.
import { defineConfig, devices } from "@playwright/test";

// The two screen sizes the app is checked at (docs/08 §1), and the narrowest its
// layouts must still fit. Tests take them from here. This file can take nothing
// from them: the image is built without tests.
export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1280, height: 800 };
export const NARROWEST = { width: 280, height: 800 };
// Files that choose the widths they need themselves, or need running only once.
const RUN_ONCE =
  /(account-layout|auth-routes|email-layout|menu|parity|reflow|reporting|styles)\.spec\.ts$/;

export default defineConfig({
  testDir: "./tests/browser",
  // Starts the app from its image, and removes it afterwards.
  globalSetup: "./tests/browser/stack.setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    // Known once the app has started.
    baseURL: process.env.E2E_BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "phone", testIgnore: RUN_ONCE, use: { viewport: PHONE, hasTouch: true } },
    { name: "desktop", testIgnore: RUN_ONCE, use: { viewport: DESKTOP } },
    { name: "once", testMatch: RUN_ONCE },
  ],
});
