import type Phaser from 'phaser'
import { clearOfClock, fitViewport, type Viewport } from '../core/viewport'
import { detectTablet, isInstalled } from '../platform/device'
import { shade } from './palette'

export function measure(): Viewport {
  const dpr = window.devicePixelRatio || 1
  const { style } = document.documentElement
  const inset = parseFloat(getComputedStyle(document.getElementById('clock')!).height) || 0
  const { innerWidth: width, innerHeight, screen } = window
  const { top, height } = clearOfClock({ width, height: innerHeight, screen, inset, iosApp: isInstalled() && detectTablet(navigator) === 'ipad' })
  style.setProperty('--top', `${top}px`)
  style.setProperty('--full', `${top + height}px`)
  return fitViewport(Math.round(width * dpr), Math.round(height * dpr), dpr)
}

/** Size of one art pixel in CSS pixels. */
export const zoomFor = (view: Viewport) => view.scale / (window.devicePixelRatio || 1)

/** Screens wider or taller than the scenery get a wall of round holes behind it, like the shop's columns. */
function hangWall() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 16
  const c = tile.getContext('2d')!
  const dot = (cx: number, cy: number, r: number, [red, green, blue]: readonly number[]) => {
    c.fillStyle = `rgb(${red} ${green} ${blue})`
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - cx, y - cy) < r) c.fillRect(x, y, 1, 1)
  }
  dot(8, 8, 99, shade('teal', 1))
  dot(7.5, 8.5, 5, shade('teal', 2))
  dot(7.5, 7.5, 5, shade('teal', 0))
  document.getElementById('game')!.style.backgroundImage = `url(${tile.toDataURL()})`
}

/** Sizes the canvas to the window, and again whenever the window changes. */
export function followWindow(game: Phaser.Game) {
  hangWall()
  const sizeOf = (view: Viewport) => `${view.scale}/${view.width}/${view.height}/${window.devicePixelRatio}`
  const first = measure()
  let last = sizeOf(first)
  document.documentElement.style.setProperty('--pixel', `${zoomFor(first)}px`)
  const apply = () => {
    const view = measure()
    const now = sizeOf(view)
    if (now === last) return
    last = now
    const zoom = zoomFor(view)
    document.documentElement.style.setProperty('--pixel', `${zoom}px`)
    // At 1x Phaser's resize leaves the previous CSS size in place. Apply zoom last
    // so it updates both the canvas and the input bounds using the new dimensions.
    game.scale.resize(view.width, view.height)
    game.scale.setZoom(zoom)
  }
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', () => setTimeout(apply, 200))
  window.visualViewport?.addEventListener('resize', apply)
  apply()
}

/** Many tablets refresh 120 times a second. Drawing every other time looks the same in pixel art and halves the work. */
export function spareBattery(game: Phaser.Game) {
  const step = game.step.bind(game)
  let last = 0
  let held = 0
  game.step = (time: number, delta: number) => {
    held += delta
    if (time - last < 10) return
    last = time
    step(time, held)
    held = 0
  }
}
