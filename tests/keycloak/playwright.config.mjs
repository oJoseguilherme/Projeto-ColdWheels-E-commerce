import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: 'acesso.spec.mjs',
  timeout: 90000,
  workers: 1,
  use: { baseURL: 'http://localhost:4200', trace: 'off', screenshot: 'off', video: 'off' }
});
