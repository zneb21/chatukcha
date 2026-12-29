/* eslint-disable @typescript-eslint/no-explicit-any -- the game is only reachable through the window here */
import type { Page } from '@playwright/test'

type Point = { x: number; y: number }
interface State {
  scene: string
  step?: string
  kind?: string
  at?: Point
  to?: Point
  size?: number
  button?: Point | undefined
  taps?: boolean
}

/** Reads what a person would look at: the open screen, any answer buttons, and where the guide points. Positions are in CSS pixels. */
function read(page: Page): Promise<State> {
  return page.evaluate(() => {
    const game = (window as any).game
    const scene = document.documentElement.dataset.scene ?? ''
    const canvas = game.canvas.getBoundingClientRect()
    const shop = game.scene.getScene('Shop')
    if (!game.scene.isActive('Shop')) return { scene }
    const k = canvas.width / shop.view.width
    const css = (x: number, y: number) => ({ x: canvas.left + (x - shop.view.left) * k, y: canvas.top + (y - shop.view.top) * k })
    const choice = shop.choices.list[0]
    const button = choice ? css(choice.x + choice.width / 2, choice.y + choice.height / 2) : undefined
    const hint = shop.hint()
    if (!hint) return { scene, button }
    const g = hint.gesture
    return { scene, button, step: `${hint.step.do}:${hint.step.target ?? ''}`, kind: g.kind, at: 'x' in g ? css(g.x, g.y) : undefined, to: g.to && css(g.to.x, g.to.y), size: (g.size ?? 0) * k, taps: shop.station.brew.kitchen.tapToPour }
  })
}

/** Waits until the shop asks for something else. */
const past = (page: Page, step: string, timeout = 60_000) =>
  page.waitForFunction((was) => { const h = (window as any).game.scene.getScene('Shop').hint(); return !h || `${h.step.do}:${h.step.target ?? ''}` !== was }, step, { polling: 'raf', timeout })

/** Plays the shop with a real mouse, the way the ghost hand shows. Stops when `until` says so. */
export async function playShop(page: Page, until: (state: State) => boolean, limit = 180_000) {
  const { mouse } = page
  const start = Date.now()
  // Pouring works by holding a thing where it stands and by carrying it over the cup. The robot takes turns.
  let carried = false
  const pause = (ms: number) => page.waitForTimeout(ms)
  while (Date.now() - start < limit) {
    const s = await read(page)
    if (until(s)) return s
    if (s.button) {
      await mouse.click(s.button.x, s.button.y)
      await pause(120)
      continue
    }
    if (!s.kind) {
      // Someone is talking or walking: tap to go on.
      const { width, height } = page.viewportSize()!
      if (s.scene === 'shop') await mouse.click(width * 0.3, height * 0.93)
      await pause(90)
      continue
    }
    if (s.kind === 'wait' || !s.at) {
      await pause(60)
      continue
    }
    const { x, y } = s.at
    if (s.kind === 'tap') {
      await mouse.click(x, y)
      await pause(140)
    } else if (s.kind === 'drag') {
      await mouse.move(x, y)
      await mouse.down()
      await mouse.move((x + s.to!.x) / 2, y - 40, { steps: 3 })
      await mouse.move(s.to!.x, s.to!.y, { steps: 3 })
      // It has to work by hovering alone, so the finger stays down until it has.
      await past(page, s.step!, 1500).catch(() => undefined)
      await mouse.up()
      await pause(120)
    } else if (s.kind === 'hold') {
      if (s.taps && !s.step!.startsWith('technique')) {
        // With tap to pour, one tap starts and the next one stops.
        await mouse.click(x, y)
        await past(page, s.step!)
        await mouse.click(x, y)
        await pause(120)
        continue
      }
      await mouse.move(x, y)
      await mouse.down()
      if (s.to && (carried = !carried)) await mouse.move(s.to.x, s.to.y, { steps: 5 })
      if (s.step!.startsWith('technique')) {
        await page.waitForFunction(() => (window as any).game.scene.getScene('Shop').blending?.() ?? true, undefined, { polling: 'raf' })
      } else await past(page, s.step!)
      await mouse.up()
      await pause(120)
    } else {
      const reach = s.size ?? 40
      await mouse.move(x, y + (s.kind === 'pull' ? reach / 2 : 0))
      await mouse.down()
      const from = Date.now()
      for (;;) {
        const t = (Date.now() - from) / 1000
        if (s.kind === 'pull') await mouse.move(x, y + (Math.cos(t * 4) * reach) / 2)
        else if (s.kind === 'shake') await mouse.move(x + Math.sin(t * 11) * reach, y)
        else await mouse.move(x + Math.cos(t * 13) * reach, y + Math.sin(t * 13) * reach * 0.5)
        const now = await read(page)
        if (now.kind !== s.kind || now.step !== s.step || t > 60) break
      }
      await mouse.up()
      await pause(120)
    }
  }
  throw new Error('The shop took too long')
}

export const seconds = 1000

/** Waits for a button with this text on any open screen, then clicks it. */
export async function press(page: Page, text: string) {
  const spot = await page.waitForFunction(
    (name) => {
      const win = window as any
      const { game } = win
      if (game.scene.isActive('Curtain') || game.scene.getScenes(true).some((s: any) => s.leaving)) return null
      const find = (list: any[]): any => {
        for (const child of list) {
          const found = child.name === `button:${name}` ? child : child.list && find(child.list)
          if (found) return found
        }
      }
      for (const scene of game.scene.getScenes(true).reverse()) {
        const button = scene.view && find(scene.children.list)
        if (!button) continue
        const canvas = game.canvas.getBoundingClientRect()
        const k = canvas.width / scene.view.width
        const at = button.getWorldTransformMatrix()
        const spot = { x: canvas.left + (at.tx + button.width / 2 - scene.view.left) * k, y: canvas.top + (at.ty + button.height / 2 - scene.view.top) * k }
        // Nobody can press a button that is still waiting outside the screen.
        if (spot.x < 0 || spot.y < 0 || spot.x > innerWidth || spot.y > innerHeight) return null
        // Cards slide in, so the button has to stay in the same place for a few drawn frames.
        const { frame } = game.loop
        const last = win.lastSpot
        if (last?.x !== spot.x || last?.y !== spot.y) win.lastSpot = { ...spot, frame }
        const still = frame - win.lastSpot.frame >= 4
        return still ? spot : null
      }
      return null
    },
    text,
    { timeout: 20 * seconds, polling: 100 },
  )
  const { x, y } = (await spot.jsonValue())!
  await page.mouse.click(x, y)
  // Leaves time for the next screen to start, so the same button is not found again.
  await page.waitForTimeout(400)
}

export async function openGame(page: Page) {
  await page.goto('./?test')
  await page.locator('html[data-scene=ready]').waitFor({ timeout: 30 * seconds })
  const { width, height } = page.viewportSize()!
  await page.mouse.click(width / 2, height / 2)
  // The next screen opens behind a curtain. A test that goes elsewhere before that would find both screens open.
  await page.waitForFunction(() => document.documentElement.dataset.scene !== 'ready' && !(window as any).game.scene.isActive('Curtain'), undefined, { timeout: 60 * seconds, polling: 100 })
}

export const served = (page: Page): Promise<number> => page.evaluate(() => (window as any).game.scene.getScene('Shop').today?.takings.served ?? 0)
