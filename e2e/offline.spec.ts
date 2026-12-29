import { expect, test } from '@playwright/test'

test.skip(process.env.ENGINE === 'webkit', 'Playwright cannot take a WebKit page offline with its service worker')

test('the game opens without a connection after one visit', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((resolve) => setTimeout(resolve, 100))
  })
  // The tunes follow after the game.
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('tunes')).keys()).length), { timeout: 20_000 }).toBe(11)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-scene', 'ready', { timeout: 15_000 })
  const tunes = await page.evaluate(async () => Promise.all((await (await caches.open('tunes')).keys()).map(async (key) => (await fetch(key.url)).ok)))
  expect(tunes.every(Boolean)).toBe(true)
})

test('an update replaces every file that changed', async ({ request }) => {
  const list = [...(await (await request.get('./sw.js')).text()).matchAll(/url:"([^"]+)",revision:(null|"\w+")/g)]
  expect(list.length).toBeGreaterThan(50)
  // Without a revision the browser never looks at a file again, so its name has to change with its contents.
  const stuck = list.filter(([, url, revision]) => revision === 'null' && !/^assets\/.+-[\w-]{8}\.\w+$/.test(url!)).map(([, url]) => url)
  expect(stuck).toEqual([])
})
