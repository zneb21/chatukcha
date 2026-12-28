import type Phaser from 'phaser'
import { shade, type Ramp } from '../render/palette'
import { hash, Pixels } from '../render/pixels'
import { upload } from '../render/texture'

/** A block with stepped corners, so nothing in the interface looks like a rounded web card. */
function block(p: Pixels, x0: number, y0: number, x1: number, y1: number, cut: number, paint: (x: number, y: number) => readonly [number, number, number]) {
  for (let y = y0; y <= y1; y++) {
    const edge = Math.min(y - y0, y1 - y)
    const step = Math.max(0, cut - edge)
    for (let x = x0 + step; x <= x1 - step; x++) p.set(x, y, paint(x, y))
  }
}

export type ButtonState = 'idle' | 'down' | 'off'

/** A chunky wooden or enamel button. Pressing it moves the face down by two pixels. */
export function buttonTexture(scene: Phaser.Scene, width: number, height: number, ramp: Ramp, state: ButtonState): string {
  const key = `button-${ramp}-${width}x${height}-${state}`
  if (scene.textures.exists(key)) return key
  const p = new Pixels(width, height)
  const use = state === 'off' ? 'stone' : ramp
  const sink = state === 'down' ? 2 : 0
  const w = width - 1
  const h = height - 1
  block(p, 0, sink, w, h, 2, () => shade('ink', 1))
  block(p, 1, sink + 1, w - 1, h - 1, 2, () => shade(use, 1))
  block(p, 1, sink + 1, w - 1, h - 4 + sink, 2, (_x, y) => shade(use, y === sink + 1 ? 4 : y < sink + 4 ? 3 : 2))
  // Worn paint: a few brighter flecks along the top edge.
  for (let x = 4; x < w - 4; x++) if (hash(x, width, 5) > 0.93) p.set(x, sink + 2, shade(use, 4))
  return upload(scene, key, p)
}

/** Order paper: warm, slightly speckled, with a darker lower edge. */
export function paperTexture(scene: Phaser.Scene, width: number, height: number, torn = false): string {
  const key = `paper-${width}x${height}-${torn}`
  if (scene.textures.exists(key)) return key
  const p = new Pixels(width, height)
  const w = width - 1
  const h = height - 1
  block(p, 0, 0, w, h, 2, () => shade('ink', 1))
  block(p, 1, 1, w - 1, h - 1, 2, (x, y) => (y >= h - 2 ? shade('wood', 5) : hash(x >> 1, y, 3) > 0.985 ? shade('wall', 3) : shade('wall', 4)))
  p.row(4, w - 4, 1, shade('wall', 5))
  if (torn)
    for (let x = 0; x < width; x++) {
      const bite = (x >> 2) % 2 === 0 ? 2 : 0
      for (let y = h - bite; y <= h; y++) p.data[(y * width + x) * 4 + 3] = 0
      p.set(x, h - bite - 1, shade('wood', 3))
    }
  return upload(scene, key, p)
}

/** A wooden shelf with a lit front edge and two brackets. */
export function shelfTexture(scene: Phaser.Scene, width: number): string {
  const key = `shelf-${width}`
  if (scene.textures.exists(key)) return key
  const p = new Pixels(width, 16)
  for (const x of [14, width - 20]) for (let y = 5; y < 15; y++) p.row(x + (y > 11 ? y - 11 : 0), x + 5 - (y > 11 ? y - 11 : 0), y, shade('ink', 1))
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < width; x++) {
      const grain = hash(x >> 4, y, 11) > 0.72 ? 1 : 0
      p.set(x, y, y === 0 || y === 6 || x === 0 || x === width - 1 ? shade('ink', 1) : shade('wood', y === 1 ? 5 : y < 4 ? 3 + grain : 2))
    }
  return upload(scene, key, p)
}
