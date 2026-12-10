import { defineConfig } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 4321)

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  workers: 2,
  use: { baseURL: `http://localhost:${port}`, browserName: 'chromium', headless: true, trace: 'retain-on-failure' },
  webServer: { command: `npm run preview -- --port ${port} --ignore-lock`, url: `http://localhost:${port}`, reuseExistingServer: true },
})