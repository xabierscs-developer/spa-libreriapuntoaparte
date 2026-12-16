import { defineConfig } from "@playwright/test";

// Tres anchos como en la guía de diseño: escritorio, tablet y móvil.
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 45_000,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:5173",
    browserName: "chromium",
    // En redes con proxy TLS corporativo `playwright install` puede fallar: PW_CHANNEL=msedge usa el Edge instalado.
    channel: process.env.PW_CHANNEL || undefined,
    launchOptions: { executablePath: process.env.PW_EXECUTABLE_PATH || undefined },
    headless: true,
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
  },
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: "npm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
