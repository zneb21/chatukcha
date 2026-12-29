import type Phaser from 'phaser'
import { shade, type Ramp, type RGB } from '../render/palette'
import { hash, Pixels } from '../render/pixels'
import { upload } from '../render/texture'

/** How far a corner cuts in, for each row counted from the edge. Small corners step in once, like cut card. Large ones are round. */
const cut = (row: number, r: number) => (row >= r ? 0 : r <= 5 ? Math.max(0, r - 1 - row * 2 + (row ? 0 : 1)) : Math.round(r - Math.sqrt(Math.max(0, r * r - (r - row - 0.5) ** 2))))

/** A rectangle with true pixel-round corners, or a pill when the radius is half its height. */
function slab(p: Pixels, x0: number, y0: number, x1: number, y1: number, r: number, paint: RGB | ((x: number, y: number) => RGB)) {
  r = Math.min(r, Math.floor((y1 - y0 + 1) / 2), Math.floor((x1 - x0 + 1) / 2))
  for (let y = y0; y <= y1; y++) {
    const inset = cut(Math.min(y - y0, y1 - y), r)
    for (let x = x0 + inset; x <= x1 - inset; x++) p.set(x, y, typeof paint === 'function' ? paint(x, y) : paint)
  }
}

/** Soft shade under something that floats over the room. */
function dropShade(p: Pixels, x0: number, y0: number, x1: number, y1: number, r: number) {
  slab(p, x0, y0, x1, y1, r, shade('ink', 1))
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i]) p.data[i] = 72
}

function cached(scene: Phaser.Scene, key: string, width: number, height: number, draw: (p: Pixels) => void) {
  if (scene.textures.exists(key)) return key
  const p = new Pixels(width, height)
  draw(p)
  return upload(scene, key, p)
}

export type ButtonState = 'idle' | 'down' | 'off'

/** Colours of a button: its outline, the thick side below, the face and the light along its top. */
const FACES: Partial<Record<Ramp, [RGB, RGB, RGB, RGB]>> = {
  wall: [shade('teal', 1), shade('teal', 3), shade('wall', 5), shade('white', 3)],
  mango: [shade('mango', 0), shade('mango', 1), shade('mango', 3), shade('mango', 4)],
  stone: [shade('wall', 0), shade('wall', 1), shade('wall', 2), shade('wall', 3)],
}
const faces = (ramp: Ramp) => FACES[ramp] ?? [shade(ramp, 0), shade(ramp, 0), shade(ramp, 2), shade(ramp, 3)]

/** A thick key, cut from one piece. Pressing it sinks the face onto its side. */
export function buttonTexture(scene: Phaser.Scene, width: number, height: number, ramp: Ramp, state: ButtonState): string {
  return cached(scene, `button-${ramp}-${width}x${height}-${state}`, width, height, (p) => {
    const [edge, side, face, light] = faces(state === 'off' ? 'stone' : ramp)
    const w = width - 1
    const h = height - 1
    const sink = state === 'down' ? 3 : 0
    slab(p, 0, sink, w, h, 4, edge)
    slab(p, 1, sink + 1, w - 1, h - 1, 3, side)
    slab(p, 1, sink + 1, w - 1, h - 5 + sink, 3, light)
    slab(p, 1, sink + 2, w - 1, h - 5 + sink, 3, face)
  })
}

/** A cream card, or a small plate for a number. `torn` makes it a till receipt. */
export function paperTexture(scene: Phaser.Scene, width: number, height: number, torn = false): string {
  return cached(scene, `paper-${width}x${height}-${torn}`, width, height, (p) => {
    const w = width - 1
    const h = height - 1
    if (torn) {
      slab(p, 0, 0, w, h, 3, shade('wood', 3))
      slab(p, 1, 1, w - 1, h, 2, shade('wall', 5))
      p.row(2, w - 2, 1, shade('mango', 3))
      p.row(1, w - 1, 2, shade('mango', 3))
      p.row(1, w - 1, 3, shade('mango', 2))
      for (let y = 4; y < h; y++) p.set(w - 1, y, shade('wall', 3))
      // A row of bites along the bottom.
      for (let x = 0; x < width; x++) {
        const bite = Math.abs((x % 8) - 4)
        for (let y = h - bite; y <= h; y++) p.data[(y * width + x) * 4 + 3] = 0
        p.set(x, h - bite - 1, shade('wood', 3))
      }
      return
    }
    if (height <= 36) {
      // A ticket, with a bite out of each end and a row of holes where it tears.
      slab(p, 0, 0, w, h, 3, shade('teal', 1))
      slab(p, 1, 1, w - 1, h - 1, 2, shade('wall', 3))
      slab(p, 1, 1, w - 1, h - 3, 2, shade('wall', 5))
      const mid = Math.floor(h / 2)
      for (let dy = -4; dy <= 4; dy++) {
        const deep = Math.round(Math.sqrt(20 - dy * dy)) - 1
        for (const side of [0, 1]) {
          for (let x = 0; x < deep; x++) p.data[((mid + dy) * width + (side ? w - x : x)) * 4 + 3] = 0
          p.set(side ? w - Math.max(0, deep) : Math.max(0, deep), mid + dy, shade('teal', 1))
        }
      }
      return
    }
    // A sheet from the menu: a printed orange edge on top and a thin line inside.
    slab(p, 0, 0, w, h, 4, shade('teal', 1))
    slab(p, 1, 1, w - 1, h - 1, 3, shade('wall', 3))
    slab(p, 1, 1, w - 1, h - 3, 3, shade('wall', 5))
    for (let y = 1; y < 5; y++) p.row(1 + cut(y - 1, 3), w - 1 - cut(y - 1, 3), y, shade('mango', y === 1 ? 4 : 3))
    p.row(1, w - 1, 5, shade('mango', 1))
  })
}

/** How far a clipboard reaches past its paper: on every side, and above it, where the clip is. */
const BOARD = 9
const CLIP = 18
/** The metal round a tray. */
const EDGE = 4

/** A sheet of paper on something from the shop. Tall ones hang on a wooden clipboard, low ones lie in an orange tray. The paper has exactly the size asked for. */
export function panel(scene: Phaser.Scene, x: number, y: number, width: number, height: number, align = 0) {
  const tall = height >= 100
  const side = tall ? BOARD : EDGE
  const above = tall ? CLIP : EDGE
  const key = cached(scene, `panel-${width}x${height}`, width + side * 2 + 6, height + above + side + 9, (p) => {
    const [w, y0, y1] = [width + side * 2 - 1, above - side, above + height + side]
    dropShade(p, 6, y0 + 7, w + 6, y1 + 8, 8)
    if (tall) {
      const grain = (gx: number, gy: number) => Math.sin(gx * 0.05 + gy * 0.9 + Math.sin(gx * 0.017) * 3) > 0.8
      slab(p, 0, y0, w, y1 + 2, 8, shade('wood', 1))
      slab(p, 1, y0 + 1, w - 1, y1 - 1, 7, (gx, gy) => shade('wood', gy === y0 + 1 ? 6 : grain(gx, gy) ? 4 : 5))
      slab(p, side + 2, above + 3, side + width + 1, above + height + 1, 1, shade('wood', 2))
    } else {
      slab(p, 0, y0, w, y1 + 2, 7, shade('mango', 0))
      slab(p, 1, y0 + 1, w - 1, y1, 6, shade('mango', 4))
      slab(p, 1, y0 + 2, w - 1, y1, 6, shade('mango', 3))
    }
    slab(p, side, above, side + width - 1, above + height - 1, 3, shade('wall', 3))
    slab(p, side, above, side + width - 1, above + height - 2, 3, shade('white', 3))
    slab(p, side, above + 1, side + width - 1, above + height - 2, 3, shade('wall', 5))
    if (!tall) return
    // The steel clip: a jaw that holds the paper, and a round grip with a hole above it.
    const c = Math.round(w / 2)
    slab(p, c - 13, 0, c + 13, 16, 8, shade('ink', 1))
    slab(p, c - 12, 1, c + 12, 16, 7, shade('stone', 4))
    slab(p, c - 12, 1, c + 12, 3, 3, shade('white', 3))
    slab(p, c - 4, 4, c + 4, 10, 4, shade('ink', 1))
    slab(p, c - 3, 5, c + 3, 9, 3, shade('wood', 4))
    slab(p, c - 31, 12, c + 31, above + 5, 3, shade('ink', 1))
    slab(p, c - 30, 13, c + 30, above + 4, 2, shade('stone', 2))
    slab(p, c - 30, 13, c + 30, above + 1, 2, shade('stone', 4))
    p.row(c - 28, c + 28, 14, shade('white', 3))
  })
  const image = scene.add.image(Math.round(x), Math.round(y), key)
  return image.setDisplayOrigin(side + Math.round(width * align), above)
}

/** An open book: two pages between green covers, with the fold `spine` pixels from the left. */
export function bookPages(scene: Phaser.Scene, x: number, y: number, width: number, height: number, spine: number) {
  const key = cached(scene, `book-${width}x${height}-${spine}`, width + 20, height + 24, (p) => {
    const [w, h] = [width + 15, height + 15]
    dropShade(p, 5, 8, w + 4, h + 8, 6)
    slab(p, 0, 0, w, h + 2, 6, shade('teal', 0))
    slab(p, 1, 1, w - 1, h - 1, 5, shade('teal', 2))
    slab(p, 2, 2, w - 1, h - 1, 5, shade('teal', 1))
    // The edges of the pages below, then the two open ones, which bend down into the fold.
    slab(p, 5, 6, w - 5, h - 4, 3, shade('wall', 1))
    slab(p, 6, 6, w - 6, h - 6, 3, shade('wall', 3))
    slab(p, 8, 5, w - 8, h - 8, 3, (px) => {
      const d = Math.abs(px - 8 - spine)
      return d < 1 ? shade('wall', 0) : d < 3 ? shade('wall', 1) : d < 7 ? shade('wall', 3) : d < 12 ? shade('wall', 4) : shade('wall', 5)
    })
  })
  return scene.add.image(Math.round(x) - 8, Math.round(y) - 8, key).setOrigin(0)
}

/** The letter board by the door: green felt with grooves in an orange frame, hung from a small hook. */
export function letterBoard(scene: Phaser.Scene, width: number, height: number) {
  const key = cached(scene, `letters-${width}x${height}`, width + 22, height + 36, (p) => {
    const [w, y0, h] = [width + 15, 12, height + 27]
    dropShade(p, 6, y0 + 7, w + 6, h + 8, 5)
    const c = Math.round(w / 2)
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) p.row(c + s * i * 3, c + s * i * 3 + 2, i, shade('wood', 1))
    slab(p, c - 2, 0, c + 2, 4, 2, shade('stone', 2))
    slab(p, 0, y0, w, h + 2, 5, shade('mango', 0))
    slab(p, 1, y0 + 1, w - 1, h - 1, 4, shade('mango', 4))
    slab(p, 1, y0 + 2, w - 1, h - 1, 4, shade('mango', 3))
    slab(p, 7, y0 + 7, w - 7, h - 7, 2, shade('mango', 0))
    slab(p, 8, y0 + 8, w - 8, h - 8, 1, (_x, py) => shade('teal', (py - y0) % 4 === 1 ? 0 : 1))
    // The frame throws a little shade on the felt.
    p.row(8, w - 8, y0 + 8, shade('ink', 1))
    p.row(8, w - 8, y0 + 9, shade('teal', 0))
  })
  return scene.add.image(-Math.round(width / 2) - 8, -20, key).setOrigin(0)
}

/** A rounded niche in the plaster with a light strip along its edge, and a stone ledge to stand things on. */
export function alcoveTexture(scene: Phaser.Scene, width: number, height: number, lit = true): string {
  return cached(scene, `alcove-${width}x${height}-${lit}`, width, height, (p) => {
    const [w, h] = [width - 1, height - 1]
    const r = Math.min(16, Math.round(height / 4))
    slab(p, 0, 0, w, h, r, shade('wall', lit ? 2 : 1))
    slab(p, 1, 1, w, h, r, shade('white', 3))
    slab(p, 1, 1, w - 1, h - 1, r - 1, lit ? shade('mango', 4) : shade('wall', 2))
    slab(p, 2, 2, w - 2, h - 1, r - 2, lit ? shade('white', 3) : shade('wall', 3))
    slab(p, 4, 4, w - 3, h - 2, r - 4, shade('wall', lit ? 4 : 2))
    // The light fades in steps from the strip to the middle.
    slab(p, 7, 7, w - 5, h - 2, r - 5, shade('wall', lit ? 5 : 3))
    const ledge = h - 8
    for (let y = ledge; y <= h - 2; y++) for (let x = 4; x <= w - 4; x++) if (p.filled(x, y)) p.set(x, y, shade('stone', y === ledge ? 4 : y < h - 3 ? 3 : 2))
  })
}

/** The plaster wall the niches are cut into, with the wavy light strip of the shop above them. */
export function plasterWall(scene: Phaser.Scene) {
  const key = cached(scene, 'plaster', 704, 448, (p) => {
    const wave = (x: number) => 60 + Math.sin(x * 0.012 + 0.6) * 9 + Math.sin(x * 0.027) * 4
    for (let x = 0; x < 704; x++) {
      const edge = Math.round(wave(x))
      for (let y = 0; y < 448; y++) {
        const cloud = Math.sin(x * 0.011 + y * 0.017) + Math.sin(x * 0.023 - y * 0.013 + 2) + Math.sin(y * 0.031 + 1) * 0.6
        let tone = cloud > 0.9 ? 4 : 3
        if (y < edge) tone = 4
        p.set(x, y, y === edge || y === edge + 1 ? shade('white', 3) : y > edge && y < edge + 5 ? shade('mango', 4) : y > edge && y < edge + 11 ? shade('wall', 5) : shade('wall', tone))
      }
      for (let y = 404; y < 448; y++) p.set(x, y, y === 404 ? shade('mango', 4) : y < 407 ? shade('mango', 3) : y === 407 ? shade('mango', 0) : shade('stone', y === 408 ? 4 : 3))
    }
  })
  return scene.add.image(0, 0, key).setOrigin(0)
}

/** The metal round the lit board, and how far its feet reach below it. */
const RIM = 9
const FEET = 16

/** A lit menu board on two feet, in the shop's own perforated orange metal. The bright face has exactly the size asked for. */
export function lightbox(scene: Phaser.Scene, x: number, y: number, width: number, height: number) {
  const key = cached(scene, `lightbox-${width}x${height}`, width + RIM * 2 + 14, height + RIM * 2 + FEET + 4, (p) => {
    const [w, h] = [width + RIM * 2 - 1, height + RIM * 2 - 1]
    // Where it stands, the shade falls away from the sun like every other shadow in the street.
    for (let i = 0; i < 9; i++) slab(p, 16 + i, h + FEET - 9 + i, w - 4 + i, h + FEET - 7 + i, 1, shade('ink', 1))
    for (let i = 3; i < p.data.length; i += 4) if (p.data[i]) p.data[i] = 84
    for (const fx of [22, w - 34]) {
      slab(p, fx, h - 4, fx + 12, h + FEET - 3, 1, shade('mango', 0))
      slab(p, fx + 1, h - 4, fx + 8, h + FEET - 5, 1, shade('mango', 2))
      slab(p, fx - 4, h + FEET - 6, fx + 16, h + FEET - 1, 2, shade('mango', 0))
      slab(p, fx - 3, h + FEET - 5, fx + 15, h + FEET - 3, 2, shade('mango', 3))
    }
    slab(p, 0, 0, w, h + 3, 20, shade('mango', 0))
    slab(p, 1, 1, w - 1, h + 2, 19, shade('mango', 1))
    slab(p, 1, 1, w - 1, h - 1, 19, shade('mango', 4))
    slab(p, 1, 2, w - 1, h - 1, 19, shade('mango', 3))
    // Holes in the metal, like the columns inside.
    const hole = (cx: number, cy: number) => {
      slab(p, cx - 1, cy - 1, cx + 2, cy + 2, 2, shade('mango', 0))
      p.row(cx, cx + 1, cy + 2, shade('mango', 4))
    }
    for (let i = 0, n = Math.round((w - 44) / 9); i <= n; i++) for (const cy of [4, h - 5]) hole(Math.round(22 + ((w - 45) * i) / n), cy)
    for (let i = 0, n = Math.round((h - 44) / 9); i <= n; i++) for (const cx of [4, w - 5]) hole(cx, Math.round(22 + ((h - 45) * i) / n))
    // The face glows brightest along its edge, where the tubes are.
    slab(p, RIM - 1, RIM - 1, w - RIM + 1, h - RIM + 1, 13, shade('mango', 0))
    slab(p, RIM, RIM, w - RIM, h - RIM, 12, shade('white', 3))
    slab(p, RIM + 3, RIM + 3, w - RIM - 3, h - RIM - 3, 10, shade('wall', 5))
  })
  return scene.add.image(Math.round(x) - RIM, Math.round(y) - RIM, key).setOrigin(0)
}

/** A card on two strings in the window of an empty shop, with a key on it. */
export function leaseTexture(scene: Phaser.Scene): string {
  return cached(scene, 'lease', 60, 44, (p) => {
    for (let i = 0; i < 12; i++) for (const s of [0, 1]) p.set(s ? 30 + i : 29 - i, i, shade('wall', 1))
    slab(p, 6, 11, 53, 42, 3, shade('red', 0))
    slab(p, 7, 12, 52, 40, 2, shade('red', 2))
    slab(p, 9, 14, 50, 38, 2, shade('wall', 5))
    slab(p, 15, 20, 26, 31, 6, shade('mango', 0))
    slab(p, 16, 21, 25, 30, 5, shade('mango', 3))
    slab(p, 19, 24, 22, 27, 2, shade('wall', 5))
    slab(p, 26, 24, 44, 27, 0, shade('mango', 0))
    p.row(26, 43, 25, shade('mango', 3))
    for (const x of [36, 41]) slab(p, x, 27, x + 2, 31, 0, shade('mango', 0))
  })
}

/** A round enamel badge for a single picture. */
export function badgeTexture(scene: Phaser.Scene, size: number, state: ButtonState): string {
  return cached(scene, `badge-${size}-${state}`, size + 3, size + 6, (p) => {
    const e = size - 1
    const sink = state === 'down' ? 3 : 0
    dropShade(p, 3, 5, e + 3, e + 5, 99)
    slab(p, 0, sink, e, e + 3, 99, shade('mango', 0))
    slab(p, 1, sink + 1, e - 1, e - 1 + sink, 99, shade('mango', 4))
    slab(p, 1, sink + 2, e - 1, e - 1 + sink, 99, shade('mango', 3))
    slab(p, 3, sink + 3, e - 3, e - 3 + sink, 99, shade('mango', 0))
    slab(p, 4, sink + 4, e - 4, e - 4 + sink, 99, shade('wall', 3))
    slab(p, 4, sink + 5, e - 4, e - 4 + sink, 99, shade('white', 3))
  })
}

/** A line on a menu: only words until a finger rests on it. */
export function lineTexture(scene: Phaser.Scene, width: number, height: number, state: ButtonState): string {
  return cached(scene, `line-${width}x${height}-${state}`, width, height, (p) => {
    if (state === 'down') slab(p, 0, 1, width - 1, height - 2, 5, shade('mango', 4))
    else for (let x = 4; x < width - 4; x += 4) p.row(x, x + 1, 0, shade('mango', 2))
  })
}

/** A dark strip with a short title, as on the printed menu. */
export function bandTexture(scene: Phaser.Scene, width: number, height = 17): string {
  return cached(scene, `band-${width}x${height}`, width, height, (p) => {
    slab(p, 0, 0, width - 1, height - 1, 3, shade('teal', 1))
    p.row(3, width - 4, height - 1, shade('teal', 0))
    for (const x of [5, width - 8]) for (let i = 0; i < 3; i++) p.row(x + (i % 2 ? 0 : 1), x + (i % 2 ? 2 : 1), Math.floor(height / 2) - 1 + i, shade('mango', 3))
  })
}

/** A small arch for a drink or a face: lit from behind, with a stone ledge in front. */
export function nicheTexture(scene: Phaser.Scene, width: number, height: number): string {
  return cached(scene, `niche-${width}x${height}`, width, height, (p) => {
    const [w, h] = [width - 1, height - 1]
    const ledge = h - Math.max(7, Math.round(h * 0.1))
    const arch = (inset: number, paint: RGB) => {
      const r = Math.min(26, w / 2 - 2) - inset
      for (let y = inset; y <= h - inset; y++) {
        const cut = y - inset < r ? Math.round(r - Math.sqrt(Math.max(0, r * r - (r - (y - inset) - 0.5) ** 2))) : 0
        p.row(inset + cut, w - inset - cut, y, paint)
      }
    }
    arch(0, shade('wall', 1))
    arch(1, shade('white', 3))
    arch(3, shade('mango', 4))
    arch(5, shade('mango', 3))
    // The light is strongest behind the thing itself.
    for (let y = 8; y < ledge; y++) for (let x = 6; x < w - 5; x++) if (Math.hypot((x - w / 2) / (w * 0.42), (y - ledge) / (h * 0.74)) < 1) p.set(x, y, shade('mango', 4))
    for (let y = ledge; y <= h - 1; y++) p.row(1, w - 1, y, shade(y === ledge ? 'white' : 'stone', y === ledge ? 3 : y > h - 3 ? 2 : 4))
  })
}

/** A speech bubble whose point reaches up to the person talking. */
export function bubbleTexture(scene: Phaser.Scene, width: number, height: number, tail: number): string {
  return cached(scene, `bubble-${width}x${height}-${tail}`, width + 3, height + 16, (p) => {
    const top = 10
    const w = width - 1
    const h = top + height - 1
    dropShade(p, 4, top + 5, w + 3, h + 5, 5)
    slab(p, 0, top, w, h + 1, 5, shade('teal', 0))
    slab(p, 2, top + 2, w - 2, h - 1, 4, shade('wall', 3))
    slab(p, 2, top + 2, w - 2, h - 3, 4, shade('white', 3))
    for (let y = 0; y <= top + 1; y++) {
      const x0 = tail + Math.round((top - y) * 0.9)
      const x1 = tail + 16 - Math.round((top - y) * 0.45)
      if (x1 < x0) continue
      p.row(x0, x1, y, shade('teal', 0))
      if (x1 - x0 > 4) p.row(x0 + 2, x1 - 2, y, shade('white', 3))
    }
  })
}

/** An enamel street sign: one colour, a thin white line inside, and two screws. */
export function signTexture(scene: Phaser.Scene, width: number, ramp: Ramp): string {
  return cached(scene, `sign-${ramp}-${width}`, width, 40, (p) => {
    const [y0, y1, w] = [5, 34, width - 1]
    slab(p, 0, y0, w, y1, 5, shade('ink', 0))
    slab(p, 1, y0 + 1, w - 1, y1 - 1, 4, shade(ramp, 0))
    slab(p, 1, y0 + 1, w - 1, y1 - 4, 4, shade(ramp, 3))
    slab(p, 1, y0 + 2, w - 1, y1 - 4, 4, shade(ramp, ramp === 'teal' ? 1 : 2))
    const line = shade('wall', 5)
    p.row(6, w - 6, y0 + 4, line)
    p.row(6, w - 6, y1 - 7, line)
    for (let y = y0 + 6; y <= y1 - 9; y++) for (const x of [4, w - 4]) p.set(x, y, line)
    for (const x of [5, w - 5]) for (const y of [y0 + 5, y1 - 8]) p.set(x, y, line)
    for (const x of [9, w - 10]) for (let i = 0; i < 2; i++) p.row(x, x + 1, 18 + i, shade(i ? 'mango' : 'wall', i ? 2 : 5))
  })
}

/** A glass straw that fills with tea and pearls. */
export function trackTexture(scene: Phaser.Scene, width: number, part: number): string {
  return cached(scene, `track-${width}-${part}`, width, 12, (p) => {
    slab(p, 0, 0, width - 1, 11, 6, shade('teal', 1))
    slab(p, 1, 1, width - 2, 10, 5, shade('blue', 5))
    const end = Math.round((width - 2) * part)
    if (end >= 10) {
      slab(p, 1, 1, end, 10, 5, shade('cha', 2))
      slab(p, 1, 1, end, 7, 5, shade('cha', 3))
      for (let x = 10; x < end - 8; x += 13) {
        const y = 4 + Math.round(hash(x, 1) * 2)
        slab(p, x, y, x + 3, y + 3, 2, shade('ink', 1))
        p.set(x + 1, y + 1, shade('cocoa', 4))
      }
    }
    p.row(6, width - 7, 2, shade('white', 3))
  })
}

/** A slice of orange, to pull along the straw. */
export function knobTexture(scene: Phaser.Scene): string {
  return cached(scene, 'knob', 21, 21, (p) => {
    for (let y = 0; y < 21; y++)
      for (let x = 0; x < 21; x++) {
        const [dx, dy] = [x - 10, y - 10]
        const r = Math.hypot(dx, dy)
        if (r > 10.4) continue
        const slice = Math.abs((((Math.atan2(dy, dx) / Math.PI) * 4 + 8.5) % 1) - 0.5) < 0.42 && r > 2
        p.set(x, y, r > 9.3 ? shade('mango', 0) : r > 7.6 ? shade('mango', 2) : r > 6.5 ? shade('wall', 5) : slice ? shade('mango', dx + dy < -4 ? 4 : 3) : shade('wall', 5))
      }
  })
}

/** The pill a number stands in: deep green enamel with a lit edge, so it reads on any wall. */
export function chipTexture(scene: Phaser.Scene, width: number): string {
  return cached(scene, `chip-${width}`, width + 3, 29, (p) => {
    const w = width - 1
    dropShade(p, 2, 4, w + 3, 28, 12)
    slab(p, 0, 0, w, 25, 12, shade('ink', 0))
    slab(p, 1, 1, w - 1, 24, 11, shade('mango', 1))
    slab(p, 1, 1, w - 1, 23, 11, shade('mango', 3))
    slab(p, 2, 2, w - 2, 22, 10, shade('teal', 0))
    slab(p, 3, 4, w - 3, 22, 9, shade('teal', 1))
  })
}

/** Marks a place in the room: a tick where something stands, a plus where nothing does yet. */
export function pinTexture(scene: Phaser.Scene, on: boolean, full: boolean): string {
  return cached(scene, `pin-${on}-${full}`, 19, 23, (p) => {
    const [edge, lip, face, light] = faces(on ? 'mango' : 'wall')
    const inside = (x: number, y: number, r: number) => Math.hypot(x - 9, y - 9) < r || (y > 9 && Math.abs(x - 9) < (r + 12 - y) * 0.62)
    for (let y = 0; y < 23; y++)
      for (let x = 0; x < 19; x++) {
        if (!inside(x, y, 9.5)) continue
        p.set(x, y, !inside(x, y, 8.3) ? edge : y > 14 ? lip : Math.hypot(x - 9, y - 10) < 7.6 ? face : light)
      }
    const mark = full ? ['.......#', '......##', '#....##.', '##..##..', '.####...', '..##....'] : ['...##...', '...##...', '.######.', '.######.', '...##...', '...##...']
    mark.forEach((row, j) => [...row].forEach((c, i) => c === '#' && p.set(5 + i, 6 + j, full && !on ? shade('moss', 1) : shade('ink', 1))))
  })
}

/** An on and off switch. */
export function switchTexture(scene: Phaser.Scene, on: boolean): string {
  return cached(scene, `switch-${on}`, 36, 22, (p) => {
    slab(p, 0, 1, 35, 20, 4, on ? shade('moss', 0) : shade('teal', 1))
    slab(p, 1, 2, 34, 19, 3, on ? shade('moss', 1) : shade('wall', 1))
    slab(p, 1, 4, 34, 19, 3, on ? shade('moss', 2) : shade('wall', 2))
    const x = on ? 17 : 0
    slab(p, x, 0, x + 18, 21, 4, on ? shade('moss', 0) : shade('teal', 1))
    slab(p, x + 1, 1, x + 17, 20, 3, shade('wall', 3))
    slab(p, x + 1, 1, x + 17, 16, 3, shade('white', 3))
    for (let i = 0; i < 3; i++) for (let y = 6; y < 12; y++) p.set(x + 6 + i * 3, y, shade('wall', 2))
  })
}

/** A small empty ring beside something that is still to do. */
export function ringTexture(scene: Phaser.Scene): string {
  return cached(scene, 'ring', 9, 9, (p) => {
    slab(p, 0, 0, 8, 8, 2, shade('teal', 2))
    slab(p, 1, 1, 7, 7, 1, shade('white', 3))
  })
}

/** A wooden shelf with a lit front edge and two brackets. */
export function shelfTexture(scene: Phaser.Scene, width: number): string {
  return cached(scene, `shelf-${width}`, width, 17, (p) => {
    for (const x of [16, width - 22]) slab(p, x, 5, x + 5, 15, 2, shade('wood', 1))
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < width; x++) {
        const grain = Math.sin(x * 0.045 + y * 1.9 + Math.sin(x * 0.013) * 3) > 0.72 ? 1 : 0
        p.set(x, y, y === 7 ? shade('wood', 0) : shade('wood', y === 0 ? 6 : y < 3 ? 5 - grain : y < 6 ? 4 - grain : 2))
      }
  })
}

/** Where things stand on the bench: a stone tray for what you take, a dark mat for what you are working on. */
export function trayTexture(scene: Phaser.Scene, width: number, height: number, kind: 'stone' | 'slate'): string {
  return cached(scene, `tray-${kind}-${width}x${height}`, width + 5, height + 6, (p) => {
    const [w, h] = [width - 1, height - 1]
    dropShade(p, 4, 5, w + 5, h + 6, 6)
    // Side edge, rim, groove and face. The stone is the shop's own grey, the mat its deep green.
    const [side, rim, groove, face] = kind === 'slate' ? [shade('ink', 1), shade('teal', 2), shade('ink', 1), shade('teal', 0)] : [shade('stone', 1), shade('wall', 5), shade('stone', 2), shade('stone', 4)]
    slab(p, 0, 0, w, h + 3, 6, side)
    slab(p, 0, 0, w, h, 6, rim)
    slab(p, 2, 2, w - 2, h - 2, 5, groove)
    slab(p, 3, 4, w - 3, h - 3, 4, (x, y) => {
      if (kind === 'slate') return Math.floor(x / 4 + y / 4) % 2 === 0 && x % 4 === 1 && y % 4 === 1 ? shade('teal', 1) : face
      return hash(x >> 1, y, 41) > 0.985 ? shade('wall', 5) : hash(x >> 1, y, 42) > 0.988 ? shade('stone', 3) : face
    })
  })
}

const GROUND: RGB = [46, 31, 47]

/** The shadow of something on the counter: dark and tight where it touches, then soft, leaning away from the window. */
export function groundTexture(scene: Phaser.Scene, width: number, depth: number, box: boolean): string {
  const lean = Math.min(13, Math.round(8 + width * 0.1))
  return cached(scene, `ground-${width}x${depth}-${box}`, width + lean + 4, depth + Math.round(lean * 0.45) + 4, (p) => {
    const stamp = (dx: number, dy: number, grow: number, alpha: number) => {
      const [a, b] = [width / 2 + grow, depth / 2 + grow]
      for (let y = Math.ceil(-b); y <= b; y++)
        for (let x = Math.ceil(-a); x <= a; x++)
          if (box ? Math.abs(x) + Math.abs(y) < a + b - 4 : (x / a) ** 2 + (y / b) ** 2 <= 1) p.set(width / 2 + 1 + x + dx, depth / 2 + 1 + y + dy, GROUND, alpha)
    }
    for (let k = lean; k > 0; k--) stamp(k, k * 0.45, 0, 74)
    stamp(0, 0, 1, 150)
  })
}
