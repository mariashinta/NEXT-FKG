import { defineConfig, devices } from "@playwright/test";

const includeHeavy = process.env.PLAYWRIGHT_INCLUDE_HEAVY === "1";
const port = process.env.APP_PORT ?? "3000";
const baseURL = process.env.APP_ORIGIN ?? `http://127.0.0.1:${port}`;

process.env.APP_ORIGIN = baseURL;

const projects = process.env.CI
  ? [
      { name: "chromium", use: { ...devices["Desktop Chrome"] } },
      { name: "firefox", use: { ...devices["Desktop Firefox"] } },
      { name: "webkit", use: { ...devices["Desktop Safari"] } },
    ]
  : [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }];

export default defineConfig({
  testDir: "./test/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Worker tunggal dipertahankan karena beberapa skenario mengubah state
  // database global, mis. fixtures Dasbor mencabut SELECT pada
  // academic.program_studi. Rincian dan jalur percepatannya ada pada
  // docs/decisions/2026-12-11-durasi-ci-playwright.md.
  workers: 1,
  // Tiap project browser berjalan pada job CI sendiri, tetapi halaman webkit
  // tetap lebih lambat daripada chromium sehingga ekspektasi UI diberi lebih
  // dari default 5 detik.
  expect: { timeout: 15_000 },
  grepInvert: includeHeavy ? undefined : /@heavy/,
  reporter: process.env.CI ? "list" : "line",
  globalSetup: "./test/e2e/global-setup.ts",
  globalTeardown: "./test/e2e/global-teardown.ts",
  use: {
    baseURL,
    headless: true,
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  projects,
});
