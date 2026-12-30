import { defineConfig, devices } from "@playwright/test";

const PORT = 3105;
/** Testy działają na wersji produkcyjnej i na własnej, pustej bazie. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, locale: "pl-PL", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 860 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /(layout|a11y)\.spec\.ts/ },
  ],
  webServer: {
    command: `rm -rf .data/e2e && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    env: { PGLITE_DIR: ".data/e2e", DATABASE_URL: process.env.E2E_DATABASE_URL ?? "", BETTER_AUTH_URL: `http://localhost:${PORT}`, BETTER_AUTH_SECRET: "sekret-tylko-do-testow-e2e-0123456789", DEALCHECK_E2E: "1" },
  },
});
