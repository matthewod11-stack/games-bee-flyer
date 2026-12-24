import { defineConfig } from '@playwright/test'
import base from './playwright.config'

const url = 'http://127.0.0.1:4186/bee-flyer/'
export default defineConfig(base, {
  workers: 1,
  webServer: {
    command: 'node scripts/serve-production.mjs',
    url,
    reuseExistingServer: false,
  },
  use: { baseURL: url, ...(process.env.BEE_CHROME === '1' ? { channel: 'chrome' } : {}) },
})
