import { defineConfig, devices } from '@playwright/test';

const PORT_FRONTEND = 3000;
const PORT_API = 3001;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'html',
  use: {
    baseURL: `http://localhost:${PORT_FRONTEND}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Un único punto de arranque: Playwright levanta front y API y espera a que
  // ambos respondan. Así CI no necesita `sleep` ni dobles arranques (N-22).
  webServer: [
    {
      command: 'npm run api',
      url: `http://localhost:${PORT_API}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npm run dev',
      url: `http://localhost:${PORT_FRONTEND}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
