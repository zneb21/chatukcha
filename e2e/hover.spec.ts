/* eslint-disable @typescript-eslint/no-explicit-any -- the game is only reachable through the window here */
import { expect as check, test, type Page } from '@playwright/test'
import { MENU } from '../src/content/menu'
import { openGame, playShop, press, seconds } from './player'

// Safari's engine draws only a few frames a second on a computer without its graphics card.
const expect = check.configure({ timeout: 30_000 })

async function openBench(page: Page, board = ['cha-yen']) {
  await openGame(page)
  await page.evaluate(async (board) => {
    const { game, session } = window as any
    await session.open(0, 'Z', 'CTC', 'cozy')
    session.save = { ...session.save, day: 3, lessons: ['tour'], board, recipes: board }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Shop')
  }, board)
  await playShop(page, ({ step }) => Boolean(step), 240 * seconds)
}

/** Opens the bench at the last station with tea in the jug and an empty large cup. */
async function ready(page: Page) {
  await openBench(page)
  await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    const { bench } = shop
    bench.teas.thai = { left: 4, quality: 1, age: 0 }
    bench.addBase('thai')
    bench.finishMix('pull', 1)
    bench.chooseSize('L')
    shop.go('build')
    shop.changed()
  })
  await page.waitForTimeout(500)
}

/** From a place on the station's sheet to the page. */
const spot = (page: Page, x: number, y: number) =>
  page.evaluate(([x, y]) => {
    const { game } = window as any
    const { view } = game.scene.getScene('Shop')
    const c = game.canvas.getBoundingClientRect()
    const k = c.width / view.width
    return { x: c.left + (x! - view.left) * k, y: c.top + (y! - view.top) * k }
  }, [x, y])
const cup = (page: Page) => page.evaluate(() => { const { bench } = (window as any).game.scene.getScene('Shop'); return { level: bench.level as number, ice: bench.cup.ice as number } })
const go = async (page: Page, x: number, y: number) => {
  const at = await spot(page, x, y)
  await page.mouse.move(at.x, at.y, { steps: 6 })
}

test('the guide waits for the tea to land before a tap can start the milk', async ({ page }) => {
  test.setTimeout(300 * seconds)
  await openBench(page)
  await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    Object.defineProperty(shop.station.mix.kitchen, 'tapToPour', { value: true })
    Object.assign(shop.order.wish, { drinkId: 'cha-yen', sugar: 'lite' })
    shop.bench.teas.thai = { left: 4, quality: 1, age: 0 }
    shop.go('mix')
  })
  await page.waitForFunction(() => !(window as any).game.scene.getScene('Shop').sliding)
  const during = await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    shop.station.mix.addBase('thai')
    return shop.hint().gesture.kind
  })
  expect(during).toBe('wait')
  const milk = await playShop(page, ({ kind }) => kind === 'hold', 15 * seconds)
  expect(milk?.step).toBe('sweeten:')
  const { x, y } = milk!.at!
  await page.touchscreen.tap(x, y)
  const sweetness = () => page.evaluate(() => (window as any).game.scene.getScene('Shop').bench.mix.sweet)
  await expect.poll(sweetness).toBeGreaterThan(0)
  await page.touchscreen.tap(x, y)
  await expect.poll(() => page.evaluate(() => (window as any).game.scene.getScene('Shop').station.mix.pouring)).toBeNull()
})

test('can close the recipe book and pour after resizing the screen', async ({ page }) => {
  test.setTimeout(480 * seconds)
  await ready(page)
  await press(page, 'Recipes')
  await expect.poll(() => page.evaluate(() => (window as any).game.scene.isActive('Book'))).toBe(true)
  const { width, height } = page.viewportSize()!
  // A browser bar comes and goes, and the last change is back to where it began.
  for (const [w, h] of [[0.8, 0.9], [1, 1.15], [0.9, 1], [1, 1]] as const) {
    await page.setViewportSize({ width: Math.round(width * w), height: Math.round(height * h) })
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())))
    await expect
      .poll(() =>
        page.evaluate(() => {
          const { scale, canvas } = (window as any).game
          const { x, y, width, height } = canvas.getBoundingClientRect()
          const near = (a: number, b: number) => Math.abs(a - b) < 1
          return {
            size: near(width, scale.width * scale.zoom) && near(height, scale.height * scale.zoom),
            taps: near(scale.canvasBounds.x, x) && near(scale.canvasBounds.y, y) && near(scale.canvasBounds.width, width) && near(scale.canvasBounds.height, height),
          }
        }),
      )
      .toEqual({ size: true, taps: true })
  }
  await press(page, 'Close')
  await expect.poll(() => page.evaluate(() => (window as any).game.scene.isActive('Shop'))).toBe(true)
  await go(page, 202, 358)
  await page.mouse.down()
  await go(page, 352, 270)
  await expect.poll(async () => (await cup(page)).level).toBeGreaterThan(0.1)
  await page.mouse.up()
})

test('pours while it hovers, stops away from the cup, and goes on when it comes back', async ({ page }) => {
  test.setTimeout(480 * seconds)
  await ready(page)
  await go(page, 202, 358)
  await page.mouse.down()
  await go(page, 352, 270)
  await expect.poll(async () => (await cup(page)).level).toBeGreaterThan(0.1)
  await go(page, 202, 330)
  await expect.poll(() => page.evaluate(() => Boolean((window as any).game.scene.getScene('Shop').station.build.pouring))).toBe(false)
  const away = (await cup(page)).level
  await page.waitForTimeout(400)
  expect((await cup(page)).level).toBe(away)
  await go(page, 352, 270)
  await expect.poll(async () => (await cup(page)).level).toBeGreaterThan(away + 0.1)
  await page.mouse.up()
})

test('gives one helping of ice for each visit', async ({ page }) => {
  test.setTimeout(480 * seconds)
  await ready(page)
  await go(page, 468, 356)
  await page.mouse.down()
  await go(page, 350, 296)
  await expect.poll(async () => (await cup(page)).ice).toBe(1)
  await page.waitForTimeout(500)
  await go(page, 356, 300)
  await page.waitForTimeout(200)
  expect((await cup(page)).ice).toBe(1)
  await go(page, 468, 340)
  // Long enough for the slowest engine to see that it left.
  await page.waitForTimeout(600)
  await go(page, 350, 296)
  await expect.poll(async () => (await cup(page)).ice).toBe(2)
  // Letting go above the cup adds nothing.
  await page.mouse.up()
  await page.waitForTimeout(200)
  expect((await cup(page)).ice).toBe(2)
})

test('keeps every syrup clear of the order slip once the shop knows all recipes', async ({ page }) => {
  test.setTimeout(480 * seconds)
  await openGame(page)
  const shelf = await page.evaluate(async (recipes) => {
    const { game, session } = window as any
    await session.open(0, 'Z', 'CTC', 'cozy')
    session.save = { ...session.save, day: 44, lessons: ['tour'], recipes, board: recipes.slice(-8) }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    const shop = game.scene.getScene('Shop')
    const ready = new Promise<void>((resolve) => shop.events.once('create', () => resolve()))
    game.scene.start('Shop')
    await ready
    const bottles = [...shop.station.mix.bottles.values()].map((b: any) => [b.x - b.width / 2, b.x + b.width / 2])
    return { bottles, slip: shop.slip.x + 158, picture: shop.portrait.x }
  }, MENU.map((d) => d.id))
  check(shelf.bottles.length).toBeGreaterThan(8)
  for (const [left, right] of shelf.bottles) {
    check(left).toBeGreaterThanOrEqual(shelf.slip)
    check(right).toBeLessThanOrEqual(shelf.picture)
  }
})

test('milk fills gradually and Sweet follows the hand across the mixing jug', async ({ page }) => {
  test.setTimeout(300 * seconds)
  await openBench(page, ['cha-yen', 'nom-yen'])
  const milk = await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    shop.go('mix')
    const mix = shop.station.mix
    const { box } = mix.bases.get('milk')
    return { x: box.x, y: box.y - 22 }
  })
  await page.waitForFunction(() => !(window as any).game.scene.getScene('Shop').sliding)
  await go(page, milk.x, milk.y)
  await page.mouse.down()
  await go(page, 365, 292)
  await page.waitForFunction(() => {
    const mix = (window as any).game.scene.getScene('Shop').station.mix
    return mix.busy && mix.level > 0 && mix.level < 1 && mix.force > 0
  })
  await page.mouse.up()
  await page.waitForFunction(() => !(window as any).game.scene.getScene('Shop').station.mix.busy)
  expect(await page.evaluate(() => (window as any).game.scene.getScene('Shop').bench.mix.base)).toBe('milk')
  const landing = () => page.evaluate(() => {
    const mix = (window as any).game.scene.getScene('Shop').station.mix
    return mix.pouring ? mix.landing : null
  })
  await go(page, 302, 308)
  await page.mouse.down()
  await go(page, 360, 290)
  await expect.poll(landing).toBeLessThan(368)
  await go(page, 392, 295)
  await expect.poll(landing).toBeGreaterThan(384)
  await go(page, 260, 260)
  await expect.poll(landing).toBeNull()
  await go(page, 376, 300)
  await expect.poll(landing).not.toBeNull()
  await page.mouse.up()
  await expect.poll(landing).toBeNull()
})
