import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: "http://localhost:4183" },
  webServer: {
    command: "npm run build && npm run preview",
    url: "http://localhost:4183",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
