/* eslint-disable @typescript-eslint/no-explicit-any -- inspect the running stations through the test window */
import { expect, test } from '@playwright/test'
import { MENU } from '../src/content/menu'
import { openGame, playShop, press } from './player'

test('upgraded tools change the drink and the slip stays above the cups', async ({ page }) => {
  test.setTimeout(120000)
  await openGame(page)
  await page.evaluate(async (ids) => {
    const { game, session } = window as any
    await session.open(0, 'Tea', 'Corner', 'cozy')
    session.save = { ...session.save, day: 35, lessons: ['tour'], recipes: ids, board: ['cha-yen', 'black-tiger', 'royal-tiger'],
      upgrades: { guide: 2, torch: 2, helper: 1, sealer: 1 } }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Shop')
  }, MENU.map(d => d.id))
  await playShop(page, s => Boolean(s.step))
  await press(page, 'Build')
  await page.waitForFunction(() => {
    const s = (window as any).game.scene.getScene('Shop')
    return s.at === 'build' && !s.sliding
  })
  const result = await page.evaluate((menu) => {
    const s = (window as any).game.scene.getScene('Shop')
    const { bench, slip } = s
    const build = s.station.build
    const order = { ...s.order, wish: { ...s.order.wish, addon: 'pearls' } }
    slip.set(order, order.plain)
    slip.refresh(null)
    const addon = slip.list.some((o: any) => o.text === 'Add black and honey pearls')
    let bottom = 0
    for (const drink of menu) {
      slip.flip('recipe')
      slip.refresh(drink)
      bottom = Math.max(bottom, slip.y + slip.list[0].height * slip.scaleY)
    }
    s.pinned = menu.find(d => d.id === 'black-tiger')
    bench.chooseSize('L')
    s.changed()
    const rate = (amount: number) => {
      bench.cup.pours = [{ liquid: 'milk', amount }]
      build.startPour('milk')
      build.pouring.time = 1
      build.tick(0.05)
      build.stopPour(true)
      return (bench.level - amount) / 0.05
    }
    const fast = rate(0.2)
    const slow = rate(0.78)
    bench.cup.tops = ['sugar']
    build.pickTorch()
    const p = s.input.activePointer
    const old = { x: p.x, y: p.y, isDown: p.isDown }
    Object.assign(p, { x: 350 + build.offset() - s.cameras.main.scrollX, y: build.rim - s.cameras.main.scrollY, isDown: true })
    const heat = (amount: number) => {
      bench.cup.torch = amount
      build.useTool(0.05)
      return bench.cup.torch - amount
    }
    const cold = heat(0.2)
    const hot = heat(0.9)
    Object.assign(p, old)
    build.dropTool()
    bench.scoop('thai')
    bench.scoop('thai')
    bench.pourWater(0.6)
    s.throwAway()
    return { addon, bottom, fast, slow, cold, hot, scoops: bench.brew.scoops, left: bench.teas.thai.left, full: bench.gear.servings }
  }, MENU)
  expect(result.addon).toBe(true)
  expect(result.bottom).toBeLessThanOrEqual(244.01)
  expect(result.fast).toBeCloseTo(0.4)
  expect(result.slow).toBeCloseTo(0.16)
  expect(result.cold).toBeGreaterThan(0)
  expect(result.hot).toBeGreaterThan(0)
  expect(result.hot).toBeLessThan(result.cold / 2)
  expect(result.scoops).toBe(0)
  expect(result.left).toBe(result.full)
})
