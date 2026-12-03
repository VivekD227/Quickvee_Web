import base from "./playwright.config.js";
import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  ...base,
  reporter: [["list"], ["json", { outputFile: "C:/Users/APPRIC~1/AppData/Local/Temp/claude/ed55ac039673af8b/50388088-c01f-4a2f-b68d-2f80700ca1b8/scratchpad/rerun3.json" }], ["html", { open: "never" }]],
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
});
