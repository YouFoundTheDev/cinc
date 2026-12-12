import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 60_000,
  retries: 0,
  workers: 1, // starea demo este partajată
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    viewport: { width: 1920, height: 1080 },
    locale: "ro-RO",
    timezoneId: "Europe/Bucharest",
    storageState: "tests/e2e/.auth/medic.json",
    screenshot: "off",
    trace: "retain-on-failure",
  },
  // Cu E2E_BASE_URL setat, testele rulează pe un server deja pornit (local pe alt port sau Vercel).
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: "SIM_SPEED=5 pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
