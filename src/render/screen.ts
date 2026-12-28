import type Phaser from 'phaser'
import { fitViewport, type Viewport } from '../core/viewport'

export function measure(): Viewport {
  const dpr = window.devicePixelRatio || 1
  return fitViewport(Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr))
}

/** Size of one art pixel in CSS pixels. */
export const zoomFor = (view: Viewport) => view.scale / (window.devicePixelRatio || 1)

/** Keeps the canvas at a whole number of device pixels per art pixel whenever the window changes. */
export function followWindow(game: Phaser.Game) {
  let last = ''
  const apply = () => {
    const view = measure()
    const now = `${view.scale}/${view.width}/${view.height}/${window.devicePixelRatio}`
    if (now === last) return
    last = now
    game.scale.setZoom(zoomFor(view))
    game.scale.resize(view.width, view.height)
  }
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', () => setTimeout(apply, 200))
  window.visualViewport?.addEventListener('resize', apply)
  apply()
}
