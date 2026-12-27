import { defineConfig } from "@playwright/test";

/**
 * Each worktree owns the origin `bun run setup` wrote into `.env.local`, so the
 * suite follows that instead of assuming :3000.
 */
const baseURL =
  process.env.PLAYWRIGHT_BASE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";

const isCI = Boolean(process.env.CI);
const port = new URL(baseURL).port || "80";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Spec files run side by side in CI and share one seeded school, so tests
  // that change the same data belong in one file, where they run in order.
  workers: isCI ? 4 : 1,
  reporter: isCI
    ? [["html", { open: "never" }], ["github"]]
    : [["html", { open: "never" }], ["list"]],
  use: {
    // Cloud sessions have a Chromium that Playwright did not install itself.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH },
    baseURL,
    // Recording traces and videos of passing tests cost CI a third of the run; a
    // failed test is retried with both.
    trace: isCI ? "on-first-retry" : "retain-on-failure",
    screenshot: isCI ? "on" : "only-on-failure",
    video: isCI ? "on-first-retry" : "off",
  },
  webServer: {
    command: isCI ? `bun run --bun next start --hostname 127.0.0.1 --port ${port}` : "bun run dev",
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
