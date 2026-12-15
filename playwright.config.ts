import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: './tests',
  outputDir: 'test-results/browser',
  // Clipboard tests in both suites share the operating system clipboard.
  workers: 1,
  reporter: [[process.env.GITHUB_ACTIONS ? 'github' : 'list'], ['junit', { outputFile: 'test-results/browser.xml' }]],
  use: {
    baseURL,
    viewport: { width: 960, height: 640 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm preview --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
  },
})
