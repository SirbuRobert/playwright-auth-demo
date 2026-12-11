import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://localhost:3000";
// Only start the app ourselves when testing a local URL
const { hostname, port: urlPort } = new URL(baseURL);
const isLocal = ["localhost", "127.0.0.1"].includes(hostname);
const port = urlPort || "3000";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // A test that only passes on retry still fails CI, so flakes stay visible
  failOnFlakyTests: !!process.env.CI,
  // Shards emit blob reports that CI merges into one HTML report
  reporter: process.env.CI ? "blob" : "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: isLocal
    ? {
        // Production build in CI: no on-demand compilation racing hydration
        command: process.env.CI ? `npm run build && npm run start -- -p ${port}` : `npm run dev -- -p ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      }
    : undefined,
  projects: [
    {
      name: "setup",
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: "chromium",
      testMatch: /.*\.spec\.ts/,
      testIgnore: /.*\.auth\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Only specs that need the logged-in state wait on the setup project
      name: "chromium-authenticated",
      testMatch: /.*\.auth\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "playwright/.auth/user.json",
      },
      dependencies: ["setup"],
    },
  ],
});
