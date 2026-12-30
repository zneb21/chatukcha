/* eslint-disable @typescript-eslint/no-explicit-any -- inspect Phaser scenes through the test window */
import { test, expect } from '@playwright/test'
import app from '../package.json' with { type: 'json' }
import { FRIENDS } from '../src/content/friends'
import { openGame, playShop, press, seconds } from './player'

test('an older tab cannot overwrite the newer shop or delete it', async ({ page, context }) => {
  test.setTimeout(180 * seconds)
  await openGame(page)
  expect(await page.evaluate(() => (window as any).session.open(0, 'Z', 'Corner', 'cozy'))).toBe(true)
  await expect(page.locator('#autosave')).toHaveAttribute('data-state', 'saved')
  const other = await context.newPage()
  await openGame(other)
  expect(await other.evaluate(async () => {
    const { session } = window as any
    session.slot = 0
    session.save = { ...session.save, money: 4321 }
    return session.keep()
  })).toBe(true)
  expect(await page.evaluate(() => (window as any).session.keep())).toBe(false)
  await expect(page.locator('#autosave')).toContainText('Another tab')
  expect(await page.evaluate(() => (window as any).session.remove(0))).toBe(false)
  await openGame(page)
  expect(await page.evaluate(() => (window as any).session.slots[0].save.money)).toBe(4321)
})

test('background autosave cannot undo a restore or bring a deleted shop back', async ({ page }) => {
  test.setTimeout(180 * seconds)
  await openGame(page)
  expect(await page.evaluate(async () => {
    const { session } = window as any
    await session.open(0, 'Z', 'Corner', 'cozy')
    const backup = structuredClone(session.current)
    backup.save.money = 4321
    session.save.money = 123
    await Promise.all([session.restore(0, backup), session.keepNow()])
    await session.start()
    return session.current.save.money
  })).toBe(4321)
  expect(await page.evaluate(async () => {
    const { session } = window as any
    session.save.money = 111
    await Promise.all([session.remove(0), session.keepNow()])
    await session.start()
    return session.current
  })).toBeNull()
})

test('the version follows the build and the eight friends can appear in the scrapbook', async ({ page }) => {
  test.setTimeout(180 * seconds)
  await page.goto('./?test')
  await page.locator('html[data-scene=ready]').waitFor({ timeout: 45 * seconds })
  const version = () => page.evaluate(() => (window as any).game.scene.getScenes(true).find((s: any) => s.children.getByName('build-version'))?.children.getByName('build-version').text)
  expect(await version()).toBe('v' + app.version)
  await page.mouse.click(340, 156)
  await page.waitForFunction(() => document.documentElement.dataset.scene !== 'ready' && !(window as any).game.scene.isActive('Curtain'))
  await page.evaluate(async (ids) => {
    const { game, session } = window as any
    await session.open(0, 'Z', 'Corner', 'cozy')
    session.save = { ...session.save, customers: Object.fromEntries(ids.map((id) => [id, { happy: 3, visits: 4, last: 1 }])) }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Title')
  }, FRIENDS.map((c) => c.id))
  await expect.poll(version).toBe('v' + app.version)
  await page.evaluate(() => {
    const { game } = window as any
    game.scene.stop('Title')
    game.scene.start('Book', { from: 'Shop' })
  })
  await press(page, 'Scrapbook')
  const words = () => page.evaluate(() => (window as any).game.scene.getScene('Book').children.list.map((o: any) => o.text).filter(Boolean))
  await expect.poll(words).toContain('Friendship 3 / 5')
  expect(await words()).toContain('4 visits')
  const firstPage: string[] = await words()
  if (!firstPage.includes(FRIENDS.at(-1)!.name)) await press(page, 'More')
  const names = firstPage.concat(await words())
  for (const friend of FRIENDS) expect(names).toContain(friend.name)
})

test('bin clears a tea pull and the workbench pause opens the book', async ({ page }) => {
  test.setTimeout(180 * seconds)
  await openGame(page)
  await page.evaluate(async () => {
    const { game, session } = window as any
    await session.open(0, 'Z', 'Corner', 'cozy')
    session.save = { ...session.save, lessons: ['tour'], upgrades: { helper: 2, guide: 2, sealer: 1 } }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Shop')
  })
  const start = await playShop(page, (s) => Boolean(s.step))
  expect(start.step).toBe('base:thai')
  await playShop(page, (s) => s.kind === 'pull')
  await press(page, 'Bin')
  expect(await page.evaluate(() => {
    const shop = (window as any).game.scene.getScene('Shop')
    return [shop.station.mix.game, shop.bench.mix.base, shop.bench.cup.size, shop.station.mix.shelf.visible]
  })).toEqual([null, null, null, true])
  await press(page, 'icon-pause')
  await press(page, 'Recipe book')
  await press(page, 'Scrapbook')
  expect(await page.evaluate(() => (window as any).game.scene.isActive('Book'))).toBe(true)
})

test('a quick re-grab after a high tea pull can still lower the pitcher', async ({ page }) => {
  test.setTimeout(90000)
  await openGame(page)
  await page.evaluate(async () => {
    const { game, session } = window as any
    await session.open(0, 'Z', 'Corner', 'cozy')
    session.save = { ...session.save, lessons: ['tour'], upgrades: { helper: 1 } }
    game.scene.getScenes(true).forEach((s: any) => s.scene.stop())
    game.scene.start('Shop')
  })
  const hand = await playShop(page, s => s.kind === 'pull')
  const { x, y } = hand.at!
  const low = y + hand.size! / 2
  const high = y - hand.size! / 2
  const { mouse } = page
  await mouse.move(x, low)
  await mouse.down()
  await page.waitForTimeout(100)
  await mouse.move(x, high, { steps: 12 })
  await page.waitForTimeout(200)
  await mouse.up()
  await mouse.move(x, low)
  await page.waitForTimeout(140)
  await mouse.down()
  await page.waitForTimeout(100)
  const finished = () => page.evaluate(() => (window as any).game.scene.getScene('Shop').bench.mixed)
  for (let i = 0; i < 6 && !await finished(); i++) {
    await mouse.move(x, high, { steps: 12 })
    await page.waitForTimeout(160)
    await mouse.move(x, low, { steps: 12 })
    await page.waitForTimeout(160)
  }
  await mouse.up()
  expect(await finished()).toBe(true)
})
