import { defineConfig, devices } from "@playwright/test";

// Port 3100, so tests never clash with an app on 3000.
// Set BASE_URL to test a server that is already running.
const baseURL = process.env.BASE_URL ?? "http://localhost:3100";
// The mock API has its own port for the same reason.
const mockURL = "http://localhost:4001";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    // Dates must follow Phnom Penh, whatever the phone's time zone.
    timezoneId: "America/New_York",
    trace: "retain-on-failure",
  },
  webServer: process.env.BASE_URL
    ? undefined
    : [
        { command: "pnpm --filter mock-api start", url: `${mockURL}/__mock`, env: { PORT: "4001" } },
        {
          command: "pnpm build && pnpm start --port 3100",
          url: baseURL,
          timeout: 180_000,
          // Everything a build needs, so the tests run without any set-up. See "Settings for a build" in README.md.
          env: { NEXT_DIST_DIR: ".next/e2e", API_ORIGIN: mockURL, MOCK_CONTROLS: "true", NEXT_PUBLIC_DEMO: "true" },
        },
      ],
});
