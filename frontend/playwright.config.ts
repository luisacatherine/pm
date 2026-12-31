import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: "http://localhost:18000",
    trace: "retain-on-failure",
  },
  // Tests share one account, so they cannot run in parallel.
  workers: 1,
  // A separate container with no volume, so tests never touch the real board.
  webServer: {
    command:
      "docker build -q -t pm-e2e .. && exec docker run --rm --name pm-e2e -e OPENROUTER_API_KEY=unused -p 127.0.0.1:18000:8000 pm-e2e",
    url: "http://localhost:18000/api/health",
    timeout: 300_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
  projects: [
    {
      name: "chrome",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
        // Tall enough that dragging does not auto-scroll the page.
        viewport: { width: 1440, height: 1000 },
      },
    },
  ],
});
