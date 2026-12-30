import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4174',
    channel: process.env.PINLAB_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chromium'),
  },
  webServer: {
    command: 'npm start',
    env: { PORT: '4174' },
    url: 'http://127.0.0.1:4174',
    timeout: 60000,
  },
});
