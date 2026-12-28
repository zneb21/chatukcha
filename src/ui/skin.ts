import type Phaser from 'phaser'
import { shade, type Ramp, type RGB } from '../render/palette'
import { hash, Pixels } from '../render/pixels'
import { upload } from '../render/texture'

/** How far a round corner cuts in, for each row counted from the edge. */
const cut = (row: number, r: number) => (row >= r ? 0 : Math.round(r - Math.sqrt(Math.max(0, r * r - (r - row - 0.5) ** 2))))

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

/** Colours of an enamel face: its edge, the lip below, the face and the light along its top. */
const ENAMEL: Partial<Record<Ramp, [RGB, RGB, RGB, RGB]>> = {
  wall: [shade('wood', 2), shade('wood', 5), shade('wall', 4), shade('wall', 5)],
  mango: [shade('mango', 0), shade('mango', 1), shade('mango', 3), shade('mango', 4)],
  stone: [shade('wall', 0), shade('wall', 1), shade('wall', 2), shade('wall', 3)],
}
const enamel = (ramp: Ramp) => ENAMEL[ramp] ?? [shade(ramp, 0), shade(ramp, 1), shade(ramp, 2), shade(ramp, 3)]

/** A glossy enamel button with a lip. Pressing it sinks the face onto the lip. */
export function buttonTexture(scene: Phaser.Scene, width: number, height: number, ramp: Ramp, state: ButtonState): string {
  return cached(scene, `button-${ramp}-${width}x${height}-${state}`, width, height, (p) => {
    const [edge, lip, face, light] = enamel(state === 'off' ? 'stone' : ramp)
    const w = width - 1
    const h = height - 1
    const r = Math.min(10, Math.floor(height / 2.4))
    const sink = state === 'down' ? 2 : 0
    slab(p, 0, sink, w, h, r, edge)
    slab(p, 1, sink + 1, w - 1, h - 1, r - 1, lip)
    slab(p, 1, sink + 1, w - 1, h - 4 + sink, r - 1, light)
    slab(p, 1, sink + 2, w - 1, h - 4 + sink, r - 1, face)
    if (state === 'off') return
    // The gloss: a short stroke and a dot at the top left.
    const shine = ramp === 'wall' ? shade('wall', 5) : shade('wall', 5)
    if (width > 24) {
      p.row(r - 1, r + 4, sink + 3, shine)
      p.set(r - 3, sink + 4, shine)
      p.set(r + 7, sink + 3, shine)
    }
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
    const r = height <= 36 ? Math.floor(height / 2.4) : 8
    slab(p, 0, 0, w, h, r, shade('wood', 2))
    slab(p, 1, 1, w - 1, h - 1, r - 1, shade('wood', 5))
    slab(p, 1, 1, w - 1, h - 3, r - 1, shade('wall', 5))
    slab(p, 1, 2, w - 1, h - 3, r - 1, shade('wall', 4))
  })
}

/** Width of the frame that runs round a panel, outside its measured size. */
const FRAME = 9

/** The big orange frame with round holes, like the columns in the shop. Its paper has exactly the size asked for. */
export function panel(scene: Phaser.Scene, x: number, y: number, width: number, height: number, align = 0) {
  const key = cached(scene, `panel-${width}x${height}`, width + FRAME * 2 + 3, height + FRAME * 2 + 6, (p) => {
    const w = width + FRAME * 2 - 1
    const h = height + FRAME * 2 + 1
    dropShade(p, 3, 5, w + 3, h + 4, 14)
    slab(p, 0, 0, w, h, 14, shade('mango', 0))
    slab(p, 1, 1, w - 1, h - 1, 13, shade('mango', 1))
    slab(p, 1, 1, w - 1, h - 4, 13, shade('mango', 4))
    slab(p, 1, 2, w - 1, h - 4, 13, shade('mango', 2))
    const hole = (hx: number, hy: number) => {
      hx = Math.round(hx)
      hy = Math.round(hy)
      for (let j = 0; j < 4; j++) p.row(hx + (j % 3 ? 0 : 1), hx + (j % 3 ? 3 : 2), hy + j, shade('mango', j === 3 ? 4 : 0))
    }
    const across = Math.round((w - 34) / 15)
    for (let i = 0; i <= across; i++) for (const hy of [3, h - 8 - 1]) hole(15 + ((w - 34) * i) / across, hy)
    const down = Math.round((h - 38) / 15)
    for (let i = 0; i <= down; i++) for (const hx of [3, w - 6]) hole(hx, 16 + ((h - 38) * i) / down)
    slab(p, FRAME - 1, FRAME - 1, FRAME + width, FRAME + height, 8, shade('mango', 0))
    slab(p, FRAME, FRAME, FRAME + width - 1, FRAME + height - 1, 7, shade('wall', 3))
    slab(p, FRAME, FRAME + 2, FRAME + width - 1, FRAME + height - 1, 7, shade('wall', 4))
  })
  const image = scene.add.image(Math.round(x), Math.round(y), key)
  return image.setDisplayOrigin(FRAME + Math.round(width * align), FRAME)
}

/** A lit alcove for a drink or a face, like the shelves in the shop. */
export function nicheTexture(scene: Phaser.Scene, width: number, height: number): string {
  return cached(scene, `niche-${width}x${height}`, width, height, (p) => {
    const w = width - 1
    const h = height - 1
    slab(p, 0, 0, w, h, 9, shade('wood', 2))
    slab(p, 1, 1, w - 1, h - 1, 8, shade('wall', 5))
    slab(p, 3, 3, w - 3, h - 3, 7, shade('mango', 3))
    slab(p, 4, 4, w - 4, h - 4, 6, shade('mango', 4))
    const cx = w / 2
    for (let y = 4; y <= h - 9; y++) {
      const half = Math.sqrt(Math.max(0, 1 - ((y - h * 0.46) / (h * 0.36)) ** 2)) * width * 0.36
      if (half > 1) p.row(cx - half, cx + half, y, shade('wall', 4))
    }
    for (let y = h - 8; y <= h - 3; y++) for (let x = 3; x <= w - 3; x++) if (p.filled(x, y)) p.set(x, y, shade('wood', y === h - 8 ? 6 : y > h - 5 ? 3 : 4))
    for (let y = h - 6; y <= h; y++) {
      const inset = cut(h - y, 9)
      for (let x = 0; x < 4; x++) for (const at of [x + inset, w - inset - x]) if (x < 3) p.set(at, y, x === 0 ? shade('wood', 2) : shade('wall', 5))
    }
    p.row(9, w - 9, h, shade('wood', 2))
  })
}

/** A speech bubble whose point reaches up to the person talking. */
export function bubbleTexture(scene: Phaser.Scene, width: number, height: number, tail: number): string {
  return cached(scene, `bubble-${width}x${height}-${tail}`, width + 3, height + 16, (p) => {
    const top = 10
    const w = width - 1
    const h = top + height - 1
    dropShade(p, 3, top + 4, w + 3, h + 5, 12)
    slab(p, 0, top, w, h + 1, 12, shade('wood', 2))
    slab(p, 1, top + 1, w - 1, h, 11, shade('wood', 5))
    slab(p, 1, top + 1, w - 1, h - 2, 11, shade('wall', 5))
    for (let y = 0; y <= top + 1; y++) {
      const x0 = tail + Math.round((top - y) * 0.9)
      const x1 = tail + 16 - Math.round((top - y) * 0.45)
      if (x1 < x0) continue
      p.row(x0, x1, y, shade('wood', 2))
      if (x1 - x0 > 2) p.row(x0 + 1, x1 - 1, y, shade('wall', 5))
    }
  })
}

/** An enamel sign with a string of little bulbs round it. */
export function signTexture(scene: Phaser.Scene, width: number, ramp: Ramp): string {
  return cached(scene, `sign-${ramp}-${width}`, width, 40, (p) => {
    const y0 = 4
    const y1 = 35
    const w = width - 1
    const [edge, lip, face, light] = [shade(ramp, 0), shade(ramp, ramp === 'teal' ? 1 : 1), shade(ramp, ramp === 'teal' ? 2 : 2), shade(ramp, 3)]
    slab(p, 0, y0, w, y1, 15, edge)
    slab(p, 1, y0 + 1, w - 1, y1 - 1, 14, lip)
    slab(p, 1, y0 + 1, w - 1, y1 - 3, 14, light)
    slab(p, 1, y0 + 2, w - 1, y1 - 3, 14, face)
    const bulb = (x: number, y: number, i: number) => {
      const on = i % 2 === 0
      p.row(x, x + 1, y, shade('wall', 5))
      p.row(x, x + 1, y + 1, on ? shade('mango', 4) : shade('mango', 3))
    }
    const count = Math.round((w - 28) / 10)
    for (let i = 0; i <= count; i++) for (const y of [y0 + 3, y1 - 7]) bulb(Math.round(14 + ((w - 29) * i) / count), y, i + (y > 20 ? 1 : 0))
    for (const [x, y] of [[6, 11], [3, 18], [6, 24]] as const) {
      bulb(x, y, y)
      bulb(w - 1 - x, y, y + 1)
    }
  })
}

/** The groove of a slider with its filled part, and the round knob that sits on it. */
export function trackTexture(scene: Phaser.Scene, width: number, part: number): string {
  return cached(scene, `track-${width}-${part}`, width, 12, (p) => {
    slab(p, 0, 0, width - 1, 11, 6, shade('wood', 2))
    slab(p, 1, 1, width - 2, 10, 5, shade('wall', 2))
    slab(p, 1, 3, width - 2, 10, 5, shade('wall', 3))
    const end = Math.round((width - 2) * part)
    if (end < 10) return
    slab(p, 1, 1, end, 10, 5, shade('mango', 2))
    slab(p, 1, 1, end, 8, 5, shade('mango', 3))
    p.row(5, end - 5, 2, shade('mango', 4))
  })
}

export function knobTexture(scene: Phaser.Scene, ramp: Ramp = 'wall'): string {
  return cached(scene, `knob-${ramp}`, 20, 20, (p) => {
    const [edge, lip, face, light] = enamel(ramp)
    const inside = (x: number, y: number, cy: number, r: number) => Math.hypot(x - 9.5, y - cy) < r
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 20; x++) {
        if (!inside(x, y, 9.5, 10)) continue
        // The face floats above its lip, with light along the top.
        const raised = inside(x, y, 8, 8.4)
        p.set(x, y, !inside(x, y, 9.5, 9) ? edge : !raised ? lip : inside(x, y, 9.5, 8.4) ? face : light)
      }
  })
}

/** Marks a place in the room: a tick where something stands, a plus where nothing does yet. */
export function pinTexture(scene: Phaser.Scene, on: boolean, full: boolean): string {
  return cached(scene, `pin-${on}-${full}`, 19, 23, (p) => {
    const [edge, lip, face, light] = enamel(on ? 'mango' : 'wall')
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
    slab(p, 0, 1, 35, 20, 10, on ? shade('moss', 0) : shade('wood', 2))
    slab(p, 1, 2, 34, 19, 9, on ? shade('moss', 1) : shade('wall', 1))
    slab(p, 1, 4, 34, 19, 9, on ? shade('moss', 2) : shade('wall', 2))
    const x = on ? 16 : 1
    slab(p, x, 2, x + 18, 20, 9, on ? shade('moss', 0) : shade('wood', 2))
    slab(p, x + 1, 3, x + 17, 19, 8, shade('wood', 5))
    slab(p, x + 1, 3, x + 17, 17, 8, shade('wall', 5))
  })
}

/** A small empty ring beside something that is still to do. */
export function ringTexture(scene: Phaser.Scene): string {
  return cached(scene, 'ring', 9, 9, (p) => {
    slab(p, 0, 0, 8, 8, 4, shade('wood', 4))
    slab(p, 1, 1, 7, 7, 3, shade('wall', 5))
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
