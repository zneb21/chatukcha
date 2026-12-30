/* eslint-disable @typescript-eslint/no-explicit-any -- the game is only reachable through the window here */
import { expect, test, type Page } from '@playwright/test'
import { openGame, playShop, press, seconds, served } from './player'

const scene = (page: Page, name: string) => expect(page.locator('html')).toHaveAttribute('data-scene', name, { timeout: 20 * seconds })

test('the welcome can be played: open the door, switch on the lights, pull the tea, name the shop', async ({ page }) => {
  test.setTimeout(400 * seconds)
  await openGame(page)
  await scene(page, 'welcome')
  /** Where the ghost hand points, in screen pixels, and how far to pull. */
  const hand = () =>
    page.evaluate(() => {
      const { game } = window as any
      const s = game.scene.getScene('Welcome')
      const box = game.canvas.getBoundingClientRect()
      const k = box.width / s.view.width
      const at = s.point && !game.scene.isActive('Curtain') ? s.point : null
      return { on: document.documentElement.dataset.scene === 'welcome', page: s.page, at: at && { x: box.left + (at.x - s.view.left) * k, y: box.top + (at.y - s.view.top) * k, up: (at.up ?? 0) * k * 1.2 } }
    })
  const seen = new Set<string>()
  const size = page.viewportSize()!
  for (let now = await hand(); now.on; now = await hand()) {
    if (now.at) seen.add(now.page)
    if (now.at?.up) {
      await page.mouse.move(now.at.x, now.at.y)
      await page.mouse.down()
      for (let i = 0; i < 3; i++) {
        await page.mouse.move(now.at.x, now.at.y - now.at.up, { steps: 6 })
        await page.waitForTimeout(900)
        await page.mouse.move(now.at.x, now.at.y, { steps: 6 })
        await page.waitForTimeout(900)
      }
      await page.mouse.up()
    } else if (now.at) await page.mouse.click(now.at.x, now.at.y)
    // Anywhere else hurries P'Nok along.
    else await page.mouse.click(size.width * 0.3, size.height * 0.9)
    await page.waitForTimeout(250)
  }
  expect([...seen]).toEqual(['street', 'room', 'tea'])
  await scene(page, 'names')
  await press(page, 'Open the shop')
  await scene(page, 'morning')
})

/** Who sits at the tables, and who ought to: everyone who has had their drink. */
const guests = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).game.scene.getScene('Shop').room.guests.map((g: any) => g.look))
const first = (page: Page): Promise<string> => page.evaluate(() => (window as any).session.current.today.visits[0].look)
const clock = (page: Page): Promise<string> => page.evaluate(() => (window as any).game.scene.getScene('Shop').watch.time.text)

test('a new owner is welcomed once, opens a shop and serves someone, and the shop is still there after a reload', async ({ page }) => {
  test.setTimeout(300 * seconds)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await openGame(page)
  await scene(page, 'welcome')
  await press(page, 'Skip')
  await scene(page, 'title')
  await press(page, 'Open shop')
  await expect(page.locator('.name-box').first()).toBeVisible()
  await page.locator('.name-box').first().fill('Tester')
  await press(page, 'Open the shop')
  await scene(page, 'morning')
  await press(page, 'Open shop')
  await scene(page, 'shop')
  // The shop opens empty. Only somebody with a drink sits down.
  expect(await guests(page)).toEqual([])
  expect(await clock(page)).toBe('10:00 AM')
  while ((await served(page)) < 1 || !(await guests(page)).length) {
    let clicks = 0
    await playShop(page, () => ++clicks > 5, 240 * seconds)
  }
  expect(await guests(page)).toEqual([await first(page)])
  await expect.poll(() => clock(page), { timeout: 20 * seconds }).toMatch(/^12:\d\d PM$/)
  await page.waitForTimeout(500)

  await openGame(page)
  await scene(page, 'title')
  // The menu says which day the last shop is on.
  await press(page, 'Continue')
  await scene(page, 'shop')
  await expect.poll(() => served(page)).toBe(1)
  expect(await guests(page)).toEqual([await first(page)])
  expect(errors).toEqual([])
})

test('the picture fills the height of the screen and none of it is cut off', async ({ page }) => {
  await openGame(page)
  await scene(page, 'welcome')
  const { width, height } = page.viewportSize()!
  const box = (await page.locator('canvas').boundingBox())!
  expect(Math.abs(box.height - height)).toBeLessThanOrEqual(3)
  expect(box.width).toBeLessThanOrEqual(width + 3)
})

test('every art pixel covers a whole number of screen pixels on a tablet', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'phones use a finer zoom, so the game is not tiny')
  await openGame(page)
  await scene(page, 'welcome')
  const ratio = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => (canvas.getBoundingClientRect().width * devicePixelRatio) / canvas.width)
  expect(Math.abs(ratio - Math.round(ratio))).toBeLessThan(0.001)
  expect(ratio).toBeGreaterThanOrEqual(3)
})

test.describe('on a first visit', () => {
  // Later visits are served from the offline copy, which hides a broken connection.
  test.use({ serviceWorkers: 'block' })

  test('a failed download offers another try and then recovers', async ({ page }) => {
    let broken = true
    await page.route('**/props-*.png', (route) => (broken ? route.abort() : route.continue()))
    await page.goto('./')
    await page.waitForTimeout(3 * seconds)
    await expect(page.locator('html')).not.toHaveAttribute('data-scene', 'ready')
    broken = false
    const { width, height } = page.viewportSize()!
    await page.mouse.click(width / 2, height * 0.9)
    await scene(page, 'ready')
  })
})

/** The tune, and whether the sound's clock is really moving. */
const heard = (page: Page) =>
  page.evaluate(async () => {
    const { nowPlaying } = window as any
    const before = nowPlaying()
    await new Promise((done) => setTimeout(done, 400))
    const after = nowPlaying()
    return after.state === 'running' && after.clock > before.clock && after.key
  })

test('the music comes back after an interruption, even when the tablet lost its sound for good', async ({ page }) => {
  test.skip(process.env.ENGINE === 'webkit', 'the WebKit that Playwright installs on Windows has no Web Audio')
  await openGame(page)
  await scene(page, 'welcome')
  const { width, height } = page.viewportSize()!
  const touch = () => page.mouse.click(width - 4, height / 2)
  await touch()
  await expect.poll(() => heard(page), { timeout: 15 * seconds }).toBe('music-title')

  await page.evaluate(() => (window as any).game.sound.context.suspend())
  await touch()
  await expect.poll(() => heard(page)).toBe('music-title')

  // After a call some tablets refuse to wake the old sound, whatever you do.
  await page.evaluate(async () => {
    const { context } = (window as any).game.sound
    context.resume = () => Promise.reject(new Error('interrupted'))
    await context.suspend()
  })
  expect(await heard(page)).toBe(false)
  await touch()
  await page.waitForTimeout(1.8 * seconds)
  await touch()
  await expect.poll(() => heard(page)).toBe('music-title')
})

for (const [drink, carton] of [['ruby', 'lemonade in the cup'], ['nom-yen', 'milk in the jug']] as const)
  test(`a drink with ${carton} can be poured and served`, async ({ page }) => {
    test.setTimeout(240 * seconds)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await openGame(page)
    await scene(page, 'welcome')
    await page.evaluate(async (id) => {
      const { game, session } = window as any
      await session.open(0, 'Tester', 'Corner', 'cozy')
      session.save = { ...session.save, day: 9, recipes: [id], board: [id] }
      game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
      game.scene.start('Shop')
    }, drink)
    await scene(page, 'shop')
    while ((await served(page)) < 1) {
      let looks = 0
      await playShop(page, () => ++looks > 5, 200 * seconds)
    }
    expect(errors).toEqual([])
  })

test('a shop that cannot be read comes back from its spare copy', async ({ page }) => {
  test.setTimeout(120 * seconds)
  await openGame(page)
  await page.evaluate(() => (window as any).session.open(0, 'Tester', 'Corner', 'cozy'))
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('chatukcha', 1)
        request.onerror = () => reject(new Error('no storage'))
        request.onsuccess = () => {
          const transaction = request.result.transaction('data', 'readwrite')
          transaction.objectStore('data').put({ save: { version: 1, savedAt: 'broken' } }, 'shop-0')
          transaction.oncomplete = () => resolve()
        }
      }),
  )
  await openGame(page)
  expect(await page.evaluate(() => (window as any).session.slots[0]?.save.name)).toBe('Tester')
  expect(await page.evaluate(async () => {
    const { session } = window as any
    session.slot = 0
    session.save.money = 314
    if (!await session.keep()) return null
    await session.start()
    return session.save.money
  })).toBe(314)
})

/** What still hangs over the workbench from the conversation at the counter. There should be nothing. */
const leftovers = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    return [...(shop.speech.visible ? ['speech'] : []), ...shop.choices.list.map(() => 'choice'), ...(shop.hudTop.visible ? ['top bar'] : [])]
  })

test('a drink that came out wrong can be made again from an empty bench', async ({ page }) => {
  test.setTimeout(300 * seconds)
  await openGame(page)
  await page.evaluate(async () => {
    const { game, session } = window as any
    await session.open(0, 'Z', 'CTC', 'cozy')
    session.save = { ...session.save, day: 3, lessons: ['tour'] }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Shop')
  })
  await playShop(page, ({ step }) => Boolean(step), 240 * seconds)
  expect(await leftovers(page)).toEqual([])
  // An empty, sealed cup is wrong for everyone.
  await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    Object.assign(shop.bench.cup, { size: 'R', sealed: true })
    shop.changed()
  })
  await playShop(page, ({ button }) => Boolean(button), 240 * seconds)
  expect(await served(page)).toBe(0)
  await playShop(page, ({ step }) => Boolean(step), 240 * seconds)
  expect(await page.evaluate(() => (window as any).game.scene.getScene('Shop').bench.cup)).toMatchObject({ size: null, sealed: false })
  expect(await leftovers(page)).toEqual([])
  while ((await served(page)) < 1) {
    let turns = 0
    await playShop(page, () => ++turns > 5, 240 * seconds)
  }
})
