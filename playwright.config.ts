import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env["PORT"] ?? 3100);
const chrome = process.env["CHROME_PATH"];
const launchOptions = {
  // Software WebGL, so the kite really flies on machines without a GPU.
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  ...(chrome ? { executablePath: chrome } : {}),
};

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  workers: 2,
  reporter: process.env["CI"] ? [["github"], ["list"]] : "list",
  use: { baseURL: process.env["BASE_URL"] ?? `http://localhost:${port}`, trace: "retain-on-failure", launchOptions },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  ...(process.env["BASE_URL"]
    ? {}
    : { webServer: { command: "node scripts/serve.mjs", env: { PORT: String(port) }, port, reuseExistingServer: false } }),
});
