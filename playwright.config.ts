import { defineConfig } from '@playwright/test'

const url = 'http://127.0.0.1:5173'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: url },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --strictPort', url },
})
