import base from "./playwright.config.js";
import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  ...base,
  reporter: [["list"]],
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
});
