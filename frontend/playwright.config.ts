import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import path from "path";

// Reuses the same env vars the app itself uses (frontend/.env.local) so these
// specs point at whatever Supabase project/API the dev server is already
// wired to — see CLAUDE.md §9.
dotenv.config({ path: path.resolve(__dirname, ".env.local") });

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  // Real network calls to a live hosted Supabase project (Auth account
  // creation, remote JWKS verification) routinely take longer than
  // Playwright's 5s assertion default — this isn't flakiness, it's actual
  // round-trip latency against real infrastructure, not a mocked backend.
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
