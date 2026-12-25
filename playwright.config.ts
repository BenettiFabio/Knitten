import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  // On GitHub, failures also show up as annotations on the run.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4179',
    locale: 'it-IT',
    // Locally on Windows, Edge is already installed.
    channel: process.env.CI ? undefined : 'msedge',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
    { name: 'laptop', use: { viewport: { width: 1366, height: 768 } } },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4179 --strictPort', port: 4179, reuseExistingServer: !process.env.CI },
})
