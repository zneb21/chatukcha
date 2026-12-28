import type Phaser from 'phaser'
import { fitViewport, type Viewport } from '../core/viewport'
import { shade } from './palette'

export function measure(): Viewport {
  const dpr = window.devicePixelRatio || 1
  return fitViewport(Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr), dpr)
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
  let last = ''
  const apply = () => {
    const view = measure()
    const now = `${view.scale}/${view.width}/${view.height}/${window.devicePixelRatio}`
    if (now === last) return
    last = now
    document.documentElement.style.setProperty('--pixel', `${zoomFor(view)}px`)
    game.scale.setZoom(zoomFor(view))
    game.scale.resize(view.width, view.height)
  }
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', () => setTimeout(apply, 200))
  window.visualViewport?.addEventListener('resize', apply)
  apply()
}
