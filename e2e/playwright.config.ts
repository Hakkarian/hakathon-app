import { defineConfig, devices } from '@playwright/test';
import path from 'path';

/**
 * Playwright configuration for Classic Web Chat Server E2E tests
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: '.',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : 3,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: './test-results/html-report' }],
    ['json', { outputFile: './test-results/test-results.json' }],
  ],

  // Global timeout for each test
  timeout: 60000,
  expect: {
    timeout: 10000,
  },

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
    viewport: { width: 1280, height: 720 },
    actionTimeout: 5000,
    navigationTimeout: 10000,
  },

  projects: [
    // Main test projects
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // Mobile projects
    { name: 'Mobile Chrome', use: { ...devices['Pixel 5'] } },
    { name: 'Mobile Safari', use: { ...devices['iPhone 12'] } },
  ],

  // Web server configuration - disabled for now, run servers manually
  // webServer: {
  //   command: 'npm run start:e2e',
  //   url: 'http://localhost:3000/health',
  //   reuseExistingServer: !process.env.CI,
  //   timeout: 120000,
  // },
});
