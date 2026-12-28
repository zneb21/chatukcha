import { expect, test } from '@playwright/test'

test.skip(process.env.ENGINE === 'webkit', 'Playwright cannot take a WebKit page offline with its service worker')

test('the game opens without a connection after one visit', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((resolve) => setTimeout(resolve, 100))
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-scene', 'ready', { timeout: 15_000 })
})
