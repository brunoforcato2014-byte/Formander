import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://127.0.0.1:4210", ...devices["Desktop Chrome"] },
  webServer: [
    {
      command: "pnpm dev:edge",
      url: "http://127.0.0.1:8787/api/v1/health",
      reuseExistingServer: !process.env["CI"],
      timeout: 120_000,
    },
    {
      command:
        "pnpm --filter @formander/web exec ng serve --host 127.0.0.1 --port 4210",
      url: "http://127.0.0.1:4210",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
