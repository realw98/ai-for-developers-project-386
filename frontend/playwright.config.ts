import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5173",
    browserName: "chromium",
  },
  webServer: [
    {
      command: "bash e2e/start-backend.sh",
      url: "http://127.0.0.1:5000/api/health",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "pnpm dev",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: true,
    },
  ],
})
