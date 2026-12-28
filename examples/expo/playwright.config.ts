import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: "http://localhost:4185" },
  webServer: {
    command: "npm run export:web && npm run serve:web",
    url: "http://localhost:4185",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
