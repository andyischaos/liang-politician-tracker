import { defineConfig, devices } from "@playwright/test";

const isolatedState = `.wrangler/e2e-${process.pid}`;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173/liang-politician-tracker/",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `pnpm exec wrangler d1 migrations apply liang-private-review --local --persist-to ${isolatedState} && pnpm exec wrangler dev --local --persist-to ${isolatedState} --ip 127.0.0.1 --port 8787 --var ENVIRONMENT:development --var MODERATOR_PASSCODE:LOCAL-TEST-ONLY-NOT-A-PRODUCTION-ACCESS-CODE --var ALLOWED_ORIGINS:http://127.0.0.1:4173`,
      url: "http://127.0.0.1:8787/v1/health",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        "VITE_REVIEW_API_URL=http://127.0.0.1:8787 pnpm dev --port 4173 --strictPort",
      url: "http://127.0.0.1:4173/liang-politician-tracker/",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
