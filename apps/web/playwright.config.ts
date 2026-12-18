import { defineConfig, devices } from "@playwright/test";

// Runs against the production build served by `vite preview` (base path /brew/).
// Locally: `pnpm exec playwright install chromium` once, then `pnpm e2e` from the repo root.
const executablePath = process.env["PW_CHROMIUM_EXECUTABLE"];

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: process.env["CI"] ? "github" : "list",
  use: {
    baseURL: "http://localhost:4173/brew/",
    trace: "retain-on-failure",
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "pnpm build && pnpm preview --strictPort",
    url: "http://localhost:4173/brew/",
    reuseExistingServer: !process.env["CI"],
    timeout: 120_000,
  },
});
