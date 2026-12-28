import { defineConfig } from '@playwright/test'

// ENGINE=webkit tests the engine behind Safari. SITE_URL tests the published site instead of a local build.
const site = process.env.SITE_URL
const local = 'http://localhost:4175/chatukcha/'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  use: {
    baseURL: site ?? local,
    browserName: process.env.ENGINE === 'webkit' ? 'webkit' : 'chromium',
    screenshot: 'only-on-failure',
  },
  // Sizes in CSS pixels. Multiplied by the scale they give each real screen. The phone has a browser bar on top.
  projects: [
    { name: 'ipad-a16', use: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true } },
    { name: 'honor-pad-x9', use: { viewport: { width: 1000, height: 600 }, deviceScaleFactor: 2, hasTouch: true } },
    { name: 'phone', use: { viewport: { width: 844, height: 340 }, screen: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true } },
  ],
  webServer: site ? undefined : { command: 'pnpm build && pnpm preview --port 4175 --strictPort', url: local },
})
