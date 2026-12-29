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

test('an update replaces every file that changed', async ({ request }) => {
  const list = [...(await (await request.get('./sw.js')).text()).matchAll(/url:"([^"]+)",revision:(null|"\w+")/g)]
  expect(list.length).toBeGreaterThan(50)
  // Without a revision the browser never looks at a file again, so its name has to change with its contents.
  const stuck = list.filter(([, url, revision]) => revision === 'null' && !/^assets\/.+-[\w-]{8}\.\w+$/.test(url!)).map(([, url]) => url)
  expect(stuck).toEqual([])
})
