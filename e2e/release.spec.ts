/* eslint-disable @typescript-eslint/no-explicit-any -- the test window exposes the live Phaser scenes */
import { expect, test } from '@playwright/test'
import { openGame, playShop, press } from './player'
import { drinkById } from '../src/content/menu'
import { characterById } from '../src/core/day'
import { newSave } from '../src/core/progress'
import { idealCup, type Wish } from '../src/core/scoring'

test('a fresh install can restore a shop and resizing keeps the lease fields aligned', async ({ page }) => {
  test.setTimeout(120000)
  await openGame(page)
  await page.evaluate(() => {
    const { game } = window as any
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Title')
  })
  await press(page, 'Open shop')
  const inputs = page.locator('input.name-box')
  await expect(inputs).toHaveCount(2)
  await inputs.first().fill('Mango')
  const original = page.viewportSize()!
  for (const size of [{ width: 740, height: 368 }, original]) {
    await page.setViewportSize(size)
    await expect.poll(() => page.evaluate(() => {
      const { game } = window as any
      const scene = game.scene.getScene('Names')
      const rect = game.canvas.getBoundingClientRect()
      const scale = rect.width / scene.view.width
      const fields = [...document.querySelectorAll('input.name-box')]
      return fields.every((field, i) => {
        const box = field.getBoundingClientRect()
        const label = scene.children.list.find((o: any) => o.text === (i ? 'Name of the shop' : 'Your name'))
        return Math.abs((box.top - rect.top) / scale + scene.view.top - label.y - 12) < 1 &&
          Math.abs((box.left - rect.left) / scale + scene.view.left - label.x) < 1
      })
    })).toBe(true)
    await expect(inputs.first()).toHaveValue('Mango')
  }
  await press(page, 'Back')
  await press(page, 'Use a backup')
  await page.waitForFunction(() => (window as any).game.scene.isActive('Shops'))
  const chooser = page.waitForEvent('filechooser')
  await press(page, 'Use a backup')
  const backup = { kind: 'cha-tuk-chak-save', save: { ...newSave('Owner', 'Restored', 'cozy'), day: 17 }, today: null }
  await (await chooser).setFiles({ name: 'shop.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await expect.poll(() => page.evaluate(() => (window as any).session.slots[0]?.save.day)).toBe(17)
})

test('a regular can order off the board, recognize a usual and resume a two-cup visit', async ({ page }) => {
  test.setTimeout(160000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await openGame(page)
  const wish: Wish = { drinkId: 'nom-yen', size: 'R', sugar: 'lite', ice: 'less', addon: 'pearls' }
  await page.evaluate(async (wish) => {
    const { game, session } = window as any
    await session.open(0, 'Tea', 'Corner', 'cozy')
    session.save = { ...session.save, day: 12, lessons: ['tour'], beats: { remy: 1 }, recipes: ['cha-yen', 'nom-yen'],
      upgrades: { helper: 2, guide: 2, torch: 2, sealer: 1 } }
    const order = { wish, style: 'direct', text: 'Nom Yen with black and honey pearls.', plain: 'Nom Yen.', clearer: 'Pink milk.', also: [] }
    session.current.today = { day: 12, next: 0, visits: [{ look: 'remy', who: 'remy', beat: null, orders: [order, { ...order, wish: { ...wish, drinkId: 'cha-yen' } }] }],
      takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
    await session.keep()
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Shop')
  }, wish)
  await playShop(page, s => Boolean(s.step))
  const guide = () => page.evaluate(() => (window as any).game.scene.getScene('Shop').guide.text.text)
  await expect.poll(guide).toContain('Milk')
  await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    shop.bench.addBase('milk')
    shop.bench.addFlavour('pink')
    shop.changed()
  })
  await expect.poll(guide).toContain('half mark')
  await press(page, 'Recipes')
  await page.waitForFunction(() => (window as any).game.scene.isActive('Book'))
  expect(await page.evaluate(() => {
    const { game } = window as any
    game.scene.run('News')
    return game.scene.getScene('Book').children.list.some((o: any) => o.text === 'Nom Yen')
  })).toBe(true)
  await page.waitForFunction(() => (window as any).game.scene.isActive('News'))
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => (window as any).game.scene.getScene('News').out)).toBe(false)
  await press(page, 'Close')
  await press(page, 'icon-pause')
  await press(page, 'Settings')
  await page.waitForFunction(() => (window as any).game.scene.isActive('Settings'))
  await page.evaluate(() => (window as any).game.scene.getScene('Settings').children.getByName('switch:Left-handed').emit('pointerdown'))
  await press(page, 'Done')
  await expect.poll(() => page.evaluate(() => (window as any).game.scene.getScene('Shop').tabs.get('brew').x)).toBe(322)
  await press(page, 'Build')
  const cup = idealCup(drinkById(wish.drinkId), wish)
  await page.evaluate((cup) => {
    const shop = (window as any).game.scene.getScene('Shop')
    Object.assign(shop.bench, { mixed: true, mix: cup.mix, cup: { ...cup, sealed: false } })
    shop.changed()
  }, cup)
  await page.waitForFunction(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    return shop.bench.cup.sealed && !shop.station.build.locked
  }, undefined, { timeout: 10000 })
  expect(await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    shop.station.build.serve()
    shop.throwAway()
    shop.undo()
    return shop.bench.cup.sealed
  })).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as any).game.scene.getScene('Shop').speech.text.text), { timeout: 15000 }).toBe(characterById('remy')!.remembered)
  await openGame(page)
  expect(await page.evaluate(() => (window as any).session.slots[0].today)).toMatchObject({ next: 0, cup: 1, good: 1, takings: { served: 1, bestDrink: 'nom-yen' } })
  expect(errors).toEqual([])
})
