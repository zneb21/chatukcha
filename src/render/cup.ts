import { shade, type Ramp, type RGB } from './palette'
import type { Live } from './live'
import { hash, noise, Pixels } from './pixels'

/** One liquid in the cup. Amounts are shares of a full cup, listed from the bottom up. */
export interface Layer {
  ramp: Ramp
  /** Position on the ramp, so two liquids can share one: 1 is dark, 3 is light. */
  tone: number
  amount: number
}

/** Everything visible in a cup. The stations change it step by step and the painter draws whatever it holds. */
export interface CupLook {
  layers: Layer[]
  /** Pieces resting at the bottom. */
  bottom?: { kind: 'pearls' | 'small' | 'jelly' | 'grass' | 'pudding' | 'bomb' | 'mochi' | 'berries'; scoops: number }[]
  /** Creamy smears on the inside wall. */
  swirl?: { ramp: Ramp; tone: number; amount: number }
  /** Dark syrup stripes. */
  stripes?: { ramp: Ramp; amount: number }
  ice?: number
  /** Thin line of bubbles from pulling, 0 to 1. */
  froth?: number
  foam?: { ramp: Ramp; tone: number; amount: number }
  dust?: { ramp: Ramp; tone: number; dome?: boolean }
  garnish?: 'lemon' | 'strawberry' | 'berries' | 'pearls' | 'brulee' | 'sugar'
  sealed?: boolean
  straw?: Ramp
  /** How far the sugar on top has turned to caramel, 0 to 1, and whether a flame is on it now. */
  char?: number
  hot?: boolean
  /** Moves the surface while pouring or carrying, in pixels. */
  slosh?: number
}

export interface CupShape {
  top: number
  bottom: number
  height: number
}

export const CUPS = {
  R: { top: 56, bottom: 42, height: 74 },
  L: { top: 56, bottom: 41, height: 88 },
  T: { top: 52, bottom: 40, height: 104 },
  /** Only for the loading screen. */
  giant: { top: 94, bottom: 70, height: 118 },
  smallR: { top: 26, bottom: 19, height: 36 },
  smallL: { top: 26, bottom: 18, height: 43 },
  smallT: { top: 25, bottom: 18, height: 52 },
} satisfies Record<string, CupShape>

/** Clear space around the cup for toppings, straw and rim. */
export const MARGIN = { x: 4, top: 38, bottom: 13 }

/** Circles look this much flatter, because the camera looks down at the counter by 30 degrees. */
export const RISE = 0.46

/** Room below the axis for the round front of the base. */
export const foot = (shape: CupShape) => Math.max(MARGIN.bottom, Math.ceil((shape.bottom / 2) * RISE) + 3)

export const cupSize = (shape: CupShape) => ({
  width: shape.top + MARGIN.x * 2,
  height: shape.height + MARGIN.top + foot(shape),
})

const LOGO = ['...#####...', '..#.....#..', '.#.#####.#.', '#..#.#.#..#', '#..#.#.#..#', '#.#######.#', '#.##.#.##.#', '#.#######.#', '.#.#...#.#.', '..#.....#..', '...#####...']
const LOGO_SMALL = ['.###.', '#.#.#', '#####', '#.#.#', '.###.']

const TINT = [232, 244, 248] as const

/**
 * Paints from back to front. Heights are measured on the axis of the cup; `wall` bends a row round its front, so
 * every layer, stripe and print follows the glass.
 */
export function paintCup(out: Pixels, shape: CupShape, look: CupLook, live: Live | null = null) {
  out.clear()
  const big = shape.top > 40
  const giant = shape.top > 90
  const cx = MARGIN.x + shape.top / 2 - 0.5
  const y0 = MARGIN.top
  const y1 = y0 + shape.height - 1
  const half = (y: number) => (shape.top + (shape.bottom - shape.top) * ((y - y0) / (shape.height - 1))) / 2 - 0.5
  const left = (y: number) => Math.round(cx - half(y))
  const right = (y: number) => Math.round(cx + half(y))
  const dip = (x: number, y: number) => Math.round(half(y) * RISE * Math.sqrt(Math.max(0, 1 - ((x - cx) / half(y)) ** 2)))
  const wall = (x: number, y: number, color: RGB, alpha?: number) => out.set(x, Math.round(y) + dip(x, y), color, alpha)
  /** Everything inside a flat circle at height `y`. `u` and `v` run from -1 to 1. */
  const disc = (y: number, h: number, paint: (x: number, y: number, u: number, v: number) => void) => {
    const tall = h * RISE
    for (let j = -Math.floor(tall); j <= tall; j++)
      for (let x = Math.round(cx - h); x <= cx + h; x++) {
        const [u, v] = [(x - cx) / h, j / tall]
        if (u * u + v * v <= 1.02) paint(x, y + j, u, v)
      }
  }
  const ring = (y: number, h: number, front: boolean, color: RGB, thick = 1) => {
    for (let x = Math.round(cx - h); x <= cx + h; x++) {
      const d = Math.round(h * RISE * Math.sqrt(Math.max(0, 1 - ((x - cx) / h) ** 2)))
      for (let k = 0; k < thick; k++) out.set(x, front ? y + d + k : y - d + k, color)
      // Close the steep ends, where one step sideways is several steps down.
      const next = Math.round(h * RISE * Math.sqrt(Math.max(0, 1 - ((Math.abs(x - cx) + 1) / h) ** 2)))
      for (let k = next; k < d; k++) out.set(x, front ? y + k : y - k, color)
    }
  }

  const full = shape.height - (big ? 7 : 4)
  const total = live ? live.level / full : look.layers.reduce((sum, l) => sum + l.amount, 0)
  const surface = Math.round(y1 - total * full)
  const last = look.layers.at(-1)

  // Clear glass: a breath of blue, so an empty cup never disappears.
  disc(y0, half(y0), (x, y) => out.set(x, y, TINT, 96))
  for (let y = y0; y <= y1; y++) for (let x = left(y); x <= right(y); x++) wall(x, y, TINT, 84)
  ring(y0, half(y0), false, shade('white', 1))
  if (total === 0) ring(y1 - 1, half(y1), false, shade('white', 1))

  // Liquids.
  let floor = y1
  if (live) live.paintBody(out, cx, y1)
  else look.layers.forEach((layer, index) => {
    const top = floor - layer.amount * full
    const next = look.layers[index + 1]
    for (let y = Math.ceil(top); y <= Math.round(floor); y++) {
      const [l, r] = [left(y) + 1, right(y) - 1]
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        const wave = Math.sin(t * Math.PI * 2 + 1) * (look.slosh ?? 0) * (t - 0.5)
        if (index === look.layers.length - 1 && y < top + wave) continue
        let use = layer
        if (next) {
          // Two liquids meet in slow curls, wider than a straight line but still a clean edge.
          const curl = (noise(x * 0.16, y * 0.11, index + 3) - 0.5) * (big ? 15 : 7)
          if (y < top + curl + (big ? 4 : 2)) use = next
        }
        // A round body: a lit band left of the middle, shade on the right and a thin light edge at the far side.
        const light = t < 0.07 ? -0.4 : t < 0.2 ? 0.5 : t < 0.34 ? 0.9 : t > 0.95 ? -0.5 : t > 0.8 ? -1.3 : t > 0.64 ? -0.6 : 0
        const cloud = (noise(x * 0.13, y * 0.09, index * 7 + 1) - 0.5) * 0.7
        wall(x, y, shade(use.ramp, use.tone + light + cloud - (y > y1 - 3 ? 0.8 : 0)))
      }
    }
    floor = top - 0.01
  })

  const brim = total > 0 ? surface : y0 + 4
  if (look.stripes)
    for (let y = brim; y < y1; y++) {
      const [l, r] = [left(y) + 1, right(y) - 1]
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        const drip = noise(t * 9, y * 0.03, 21)
        const reach = 1 - (y - brim) / (y1 - brim)
        const wanted = 0.43 * look.stripes.amount
        if (drip < wanted - reach * 0.05 || (y1 - y < 14 && drip < wanted + 0.25))
          wall(x, y, shade(look.stripes.ramp, 1.6 + (drip < wanted * 0.75 ? -0.7 : 0.6) + (t < 0.15 ? 0.6 : 0)))
      }
    }

  if (look.swirl)
    for (let y = brim + 1; y < y1; y++) {
      const [l, r] = [left(y) + 1, right(y) - 1]
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        // Broad diagonal ribbons that thin out and break like cream smeared around the wall.
        const bend = noise(t * 2.6, y * 0.045, 9) * 5.5
        const band = Math.sin(y * (big ? 0.14 : 0.28) + t * 3.4 + bend)
        const edge = 1 - look.swirl.amount * 1.25
        if (band > edge) {
          const rim = band - edge
          const light = t < 0.16 ? 0.7 : t > 0.82 ? -0.9 : 0
          wall(x, y, shade(look.swirl.ramp, look.swirl.tone + light + (rim < 0.12 ? -0.8 : rim > 0.6 ? 0.7 : 0)))
        }
      }
    }

  paintBottom(out, live ? { ...look, bottom: live.bottom } : look, left, right, y1, big, dip)
  live?.paintSinking(out, cx, y1)

  // Ice under the surface shows as clear edges; the cubes on top are drawn after it.
  const size = giant ? 23 : big ? 12 : 5
  const ice = live ? 0 : (look.ice ?? 0)
  // Ice lies in a heap on whatever is at the bottom. Once the drink is deeper than the heap, it floats.
  const under = Math.min(shape.height * 0.4, (look.bottom ?? []).reduce((sum, b) => sum + b.scoops, 0) * (big ? 7 : 3))
  const heap = y1 - under - Math.ceil(ice / 3) * (size - 1)
  const floats = total > 0 && surface <= heap
  const cubes = floats ? ice : 0
  const cube = (i: number) => {
    const y = surface + Math.floor(i / 3) * (size + 3) + Math.round(hash(i, 2) * 4)
    const x = Math.round(cx - size / 2 + ((i % 3) - 1) * half(y) * 0.6 + (hash(i, 5) - 0.5) * 3)
    return { x, y: y + dip(x + size / 2, y) }
  }
  for (let i = 3; i < cubes; i++) {
    const at = cube(i)
    if (at.y + size < y1) paintIce(out, at.x, at.y, size)
  }

  if (look.froth && last && total > 0) {
    const rows = Math.round(look.froth * (big ? 6 : 3))
    for (let y = surface; y < surface + rows; y++)
      for (let x = left(y) + 1; x < right(y); x++)
        if (y < surface + rows - 2 || hash(x >> 1, y) > 0.4) wall(x, y, shade(last.ramp, hash(x >> 1, y >> 1, 4) > 0.66 ? 9 : last.tone + 1.4))
  }

  const resting = (above: boolean) => {
    for (let i = 0; !floats && i < ice; i++) {
      const row = Math.floor(i / 3)
      const y = Math.round(y1 - under - (row + 1) * (size - 1) - hash(i, 2) * 2)
      const x = Math.round(cx - size / 2 + ((i % 3) - 1) * (half(y) - size / 2 - 1) * 0.92 + (row % 2 ? 1 : -1))
      const top = y + dip(x + size / 2, y) - 1
      if (total > 0 && y > surface) {
        if (!above) paintIce(out, x, top, size)
      } else if (above) paintCube(out, x, top, size)
    }
  }
  resting(false)

  // The surface, seen from above.
  if (live) live.paintInside(out, cx, y1)
  else if (last && total > 0)
    disc(surface, half(surface) - 1, (x, y, u, v) => {
      const bubble = look.froth && hash(x >> 1, y >> 1, 4) > 1.15 - look.froth * 0.5
      const edge = u * u + v * v > 0.86 ? (v < 0 ? -0.6 : 0.9) : 0
      out.set(x, y, shade(last.ramp, bubble ? 9 : last.tone + 0.6 + edge + (look.froth ? 0.8 : 0) + (noise(x * 0.12, y * 0.24, 5) > 0.66 ? 0.6 : 0)))
    })
  resting(true)
  for (let i = 0; i < Math.min(3, cubes); i++) {
    const { x } = cube(i)
    paintCube(out, x, surface - Math.round(size * 0.75) + (i === 1 ? Math.round(size * 0.35) : -1), size)
  }

  let crown = surface
  if (look.foam) {
    const { ramp, tone, amount } = look.foam
    const depth = Math.max(2, Math.round(amount * shape.height * 0.2))
    crown = Math.max(y0 + 2, surface - Math.round(depth * 0.5))
    for (let y = crown; y < crown + depth + 5; y++) {
      const [l, r] = [left(y) + 1, right(y) - 1]
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        if (y > crown + depth + (noise(x * 0.22, 0, 31) - 0.35) * 7) continue
        wall(x, y, shade(ramp, tone - 0.4 + (t > 0.8 ? -1 : t < 0.3 ? 0.5 : 0)))
      }
    }
    // Soft folds, as the cream settles in a spiral.
    disc(crown, half(crown) - 1, (x, y, u, v) => {
      const turn = Math.sin(Math.hypot(u, v) * 9 + Math.atan2(v, u))
      out.set(x, y, shade(ramp, tone + 0.5 + (turn > 0.72 ? 0.8 : turn < -0.72 ? -0.9 : 0) + (u + v > 1.05 ? -0.8 : 0)))
    })
  }

  if (look.dust) {
    const { ramp, tone, dome } = look.dust
    const base = total > 0 ? crown : y0 + 6
    const rise = dome ? (big ? 12 : 5) : 0
    for (let k = 0; k <= rise; k++)
      disc(base - k, (half(base) - 2) * (dome ? Math.sqrt(1 - (k / (rise + 1)) ** 2) : 0.94), (x, y, u, v) => {
        const grain = hash(x >> 1, y + k * 3, 13)
        if (!dome && (u * u + v * v > 0.8 || hash(x, y, 12) < 0.12) && grain < 0.5) return
        out.set(x, y, shade(ramp, tone + (grain > 0.72 ? 1 : grain < 0.25 ? -1 : 0) + (u > 0.4 ? -0.6 : u < -0.3 ? 0.4 : 0)))
      })
  }

  if (look.garnish === 'brulee' || look.garnish === 'sugar') paintSugar(out, look, disc, wall, crown, half(crown), cx, big)
  else if (look.garnish) paintGarnish(out, look.garnish, cx, crown, half(crown), big)
  if (look.straw) paintStraw(out, cx + shape.top * 0.16, y0 - (big ? 34 : 17), look.sealed ? y0 : Math.max(y0, crown), look.straw, giant ? 9 : big ? 5 : 2)

  // The front of the glass: outline, printed stamp and one long highlight.
  for (let y = y0; y <= y1; y++) {
    out.set(left(y), y, shade('stone', 2))
    out.set(right(y), y, shade('stone', 1))
    out.set(left(y) + 1, y, shade('white', 3))
  }
  ring(y1, half(y1), true, shade('stone', 1))
  if (total === 0) ring(y1 - 1, half(y1) - 1, true, shade('white', 2))
  const logo = big ? LOGO : LOGO_SMALL
  const stampY = Math.round(y0 + shape.height * 0.36)
  if (total > 0.55 && !giant)
    logo.forEach((row, j) => [...row].forEach((char, i) => char === '#' && wall(Math.round(cx - row.length / 2) + i, stampY + j, shade('ink', 1))))
  for (let y = y0 + 5; y < y1 - 5; y++) {
    const gap = (y - y0) % (big ? 31 : 17)
    if (gap > (big ? 21 : 11)) continue
    wall(left(y) + (big ? 6 : 3), y, shade('white', 3))
    if (big && gap > 3 && gap < 17) wall(left(y) + 7, y, shade('white', 3))
  }

  if (live) live.paintSweat(out, cx, y1)

  if (look.sealed) {
    // Film pressed over the rim, tight enough to shine.
    ring(y0 + 1, half(y0) + 1, true, shade('stone', 2), 2)
    disc(y0 - 1, half(y0) + 1, (x, y, u, v) => {
      const gleam = Math.abs(u * 0.8 + v * 0.6 + 0.35) < 0.13
      out.set(x, y, u * u + v * v > 0.84 ? shade('mango', v > 0 ? 2 : 3) : gleam ? shade('white', 3) : shade('wall', u + v > 0.7 ? 4 : 5))
    })
    if (big) LOGO_SMALL.forEach((row, j) => [...row].forEach((char, i) => char === '#' && out.row(Math.round(cx) - 5 + i * 2, Math.round(cx) - 4 + i * 2, y0 - 3 + j, shade('mango', 2))))
  } else {
    ring(y0, half(y0), true, shade('white', 3), big ? 2 : 1)
    if (big) ring(y0 + 2, half(y0), true, shade('stone', 2))
    ring(y0 - (big ? 1 : 0), half(y0), false, shade('white', 3))
  }
}

function paintStraw(out: Pixels, x: number, y0: number, y1: number, ramp: Ramp, w: number) {
  for (let y = Math.max(0, y0); y < y1; y++) {
    const lean = Math.round((y1 - y) * 0.12)
    for (let i = 0; i < w; i++) out.set(x + lean + i, y, shade(ramp, y < y0 + 2 ? (i === 0 || i === w - 1 ? 3 : 0) : i === 0 ? 4 : i === w - 1 ? 1 : 3))
  }
}

/** A cube under the surface: only its edges catch the light. */
function paintIce(out: Pixels, x: number, y: number, size: number) {
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      if ((i === 0 || i === size - 1) && (j === 0 || j === size - 1)) continue
      if (i === 0 || j === 0) out.set(x + i, y + j, shade('white', 2))
      else if ((i === size - 1 || j === size - 1) && (i + j) % 5 !== 0) out.set(x + i, y + j, shade('white', 0))
      else if (size > 6 && ((i === 2 && j > 1 && j < 6) || (j === 2 && i > 1 && i < 5))) out.set(x + i, y + j, shade('white', 3))
    }
}

/** A cube that floats: a bright top, a clear front and a cooler side. */
function paintCube(out: Pixels, x: number, y: number, size: number) {
  const top = Math.round(size * 0.42)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      if ((i === 0 || i === size - 1) && (j === 0 || j === size - 1)) continue
      const color = j < top ? shade('white', j === 0 || i < 2 ? 3 : 2) : i > size * 0.72 ? shade('blue', 3) : shade('blue', j === top ? 5 : 4)
      out.set(x + i, y + j, color)
    }
  if (size > 6) for (let j = top + 2; j < size - 2; j++) out.set(x + 2, y + j, shade('white', 3))
}

/** Sugar over the whole top. Caramel spreads in patches until it closes into one glassy crust. */
function paintSugar(
  out: Pixels,
  look: CupLook,
  disc: (y: number, h: number, paint: (x: number, y: number, u: number, v: number) => void) => void,
  wall: (x: number, y: number, color: RGB) => void,
  crown: number,
  h: number,
  cx: number,
  big: boolean,
) {
  const char = look.char ?? (look.garnish === 'brulee' ? 1 : 0)
  const color = (x: number, y: number, shine: boolean): RGB => {
    const n = noise(x * 0.25, y * 0.4, 14)
    if (noise(x * 0.17, y * 0.3, 27) * 0.75 + 0.2 >= char) return shade('wall', 3 + (hash(x, y, 3) > 0.5 ? 2 : 1))
    if (look.hot && n > 0.55) return shade('mango', n > 0.68 ? 4 : 3)
    if (shine) return shade('mango', 4)
    return shade('cha', (n > 0.6 ? 0 : 1) + (n < 0.35 ? 1 : 0) - Math.max(0, char - 1.1) * 4)
  }
  for (let k = 0; k < (big ? 3 : 1); k++) for (let x = Math.round(cx - h + 1); x < cx + h; x++) wall(x, crown + k, color(x, crown + 40 + k, false))
  disc(crown, h - 1, (x, y, u, v) => out.set(x, y, color(x, y, Math.abs(Math.hypot(u + 0.1, v + 0.1) - 0.62) < 0.08 && u + v < -0.3)))
}

type Edge = (y: number) => number

function paintBottom(out: Pixels, look: CupLook, left: Edge, right: Edge, y1: number, big: boolean, dip: (x: number, y: number) => number) {
  let base = y1 - 1
  for (const { kind, scoops } of look.bottom ?? []) {
    const size = kind === 'small' ? 2 : big ? (kind === 'pearls' || kind === 'bomb' || kind === 'berries' ? 5 : 6) : kind === 'pearls' ? 3 : 3
    const rows = Math.max(1, Math.round(scoops * (kind === 'small' ? 3 : 2)))
    for (let row = 0; row < rows; row++) {
      const y = Math.round(base - row * (size - 0.6))
      const l = left(y) + 1
      const r = right(y) - size
      for (let x = l + (row % 2) * (size / 2); x <= r; x += size + 0.4) {
        const jx = Math.round(x + (hash(Math.round(x), row, 3) - 0.5) * 1.4)
        const jy = y - size + 1 - Math.round(hash(Math.round(x), row, 6))
        const px = Math.min(jx, right(Math.min(y1, jy + size - 1)) - size)
        paintPiece(out, kind, px, jy + dip(px + size / 2, Math.min(y1, y)), size, hash(Math.round(x), row, 9))
      }
    }
    base -= rows * (size - 0.6) + 1
  }
}

export type Piece = NonNullable<CupLook['bottom']>[number]['kind']
const PIECES: Record<NonNullable<CupLook['bottom']>[number]['kind'], { ramp: Ramp; tone: number; alt?: Ramp; round: boolean }> = {
  pearls: { ramp: 'cocoa', tone: 0.6, alt: 'mango', round: true },
  small: { ramp: 'white', tone: 2, round: true },
  jelly: { ramp: 'cocoa', tone: 1.4, round: false },
  grass: { ramp: 'ink', tone: 1, round: false },
  pudding: { ramp: 'mango', tone: 3, round: false },
  bomb: { ramp: 'red', tone: 2, round: true },
  mochi: { ramp: 'wall', tone: 4, round: false },
  berries: { ramp: 'blue', tone: 1, round: true },
}

export function paintPiece(out: Pixels, kind: keyof typeof PIECES, x: number, y: number, size: number, pick: number) {
  const { ramp, tone, alt, round } = PIECES[kind]
  const honey = alt && pick > 0.68
  const use = honey ? alt : ramp
  const base = honey ? 1 : tone
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      if (round && size > 2 && (i === 0 || i === size - 1) && (j === 0 || j === size - 1)) continue
      const lit = i + j < size * 0.7 ? 1 : i + j > size * 1.4 ? -1 : 0
      out.set(x + i, y + j, shade(use, base + lit))
    }
  if (size > 3) out.set(x + 1, y + 1, shade(use, base + 3))
}

function paintGarnish(out: Pixels, kind: NonNullable<CupLook['garnish']>, cx: number, y: number, half: number, big: boolean) {
  const disc = (px: number, py: number, r: number, paint: (d: number, a: number, dx: number, dy: number) => readonly [number, number, number]) => {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, j)
        if (d <= r + 0.3) out.set(px + i, py + j, paint(d / r, Math.atan2(j, i), i, j))
      }
  }
  const lemon = (px: number, py: number, r: number) =>
    disc(px, py, r, (d, a) => shade('lemon', d > 0.86 ? 1 : d > 0.7 ? 3 : Math.abs(Math.sin(a * 3)) < 0.22 || d < 0.16 ? 3 : 2))
  const s = big ? 1 : 0.5
  if (kind === 'lemon') lemon(Math.round(cx + half * 0.35), y - Math.round(3 * s), Math.round(9 * s))
  if (kind === 'strawberry') {
    lemon(Math.round(cx + half * 0.45), y - Math.round(2 * s), Math.round(8 * s))
    for (const [dx, r] of [[-0.55, 7], [-0.15, 6]] as const)
      disc(Math.round(cx + half * dx), y - Math.round(3 * s), Math.round(r * s), (d, _a, i, j) => shade(d < 0.35 ? 'pink' : 'red', d < 0.35 ? 4 : hash(i, j, 2) > 0.9 ? 3 : 2 + (i + j < -2 ? 0.6 : 0)))
  }
  if (kind === 'berries') {
    lemon(Math.round(cx + half * 0.4), y - Math.round(3 * s), Math.round(8 * s))
    for (const dx of [-0.6, -0.25, 0])
      disc(Math.round(cx + half * dx), y - Math.round(hash(dx * 10, 1) * 3), Math.max(1, Math.round(4 * s)), (d, _a, i, j) => shade('blue', d > 0.8 ? 0 : i + j < -1 ? 3 : 1))
  }
  if (kind === 'pearls')
    for (let i = 0; i < (big ? 18 : 9); i++) {
      const size = big ? 5 : 3
      const t = (i % (big ? 9 : 5)) / (big ? 8 : 4)
      const row = i >= (big ? 9 : 5) ? 1 : 0
      paintPiece(out, 'pearls', Math.round(cx - half + 2 + t * (half * 2 - size - 3)) + row * 2, y - 2 - row * (size - 1) + Math.round(hash(i, 4) * 2), size, hash(i, 1))
    }
}
