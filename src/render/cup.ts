import { shade, type Ramp } from './palette'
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
  R: { top: 50, bottom: 36, height: 70 },
  L: { top: 50, bottom: 35, height: 84 },
  T: { top: 46, bottom: 35, height: 102 },
  smallR: { top: 26, bottom: 19, height: 36 },
  smallL: { top: 26, bottom: 18, height: 43 },
  smallT: { top: 25, bottom: 18, height: 52 },
} satisfies Record<string, CupShape>

/** Clear space around the cup for toppings, straw and rim. */
export const MARGIN = { x: 4, top: 26, bottom: 2 }

export const cupSize = (shape: CupShape) => ({
  width: shape.top + MARGIN.x * 2,
  height: shape.height + MARGIN.top + MARGIN.bottom,
})

const LOGO = ['...#####...', '..#.....#..', '.#.#####.#.', '#..#.#.#..#', '#..#.#.#..#', '#.#######.#', '#.##.#.##.#', '#.#######.#', '.#.#...#.#.', '..#.....#..', '...#####...']
const LOGO_SMALL = ['.###.', '#.#.#', '#####', '#.#.#', '.###.']

export function paintCup(out: Pixels, shape: CupShape, look: CupLook) {
  out.clear()
  const big = shape.top > 40
  const cx = MARGIN.x + shape.top / 2 - 0.5
  const y0 = MARGIN.top
  const y1 = y0 + shape.height - 1
  const half = (y: number) => {
    const t = (y - y0) / (shape.height - 1)
    return (shape.top + (shape.bottom - shape.top) * t) / 2 - 0.5
  }
  /** Rounded base: the last rows step inwards. */
  const inset = (y: number) => (y >= y1 ? (big ? 3 : 2) : y === y1 - 1 ? 1 : 0)
  const left = (y: number) => Math.round(cx - half(y)) + inset(y)
  const right = (y: number) => Math.round(cx + half(y)) - inset(y)

  const full = shape.height - (big ? 7 : 4)
  const total = look.layers.reduce((sum, l) => sum + l.amount, 0)
  const surface = Math.round(y1 - total * full)

  if (look.straw) paintStraw(out, cx + shape.top * 0.16, y0 - (big ? 22 : 12), y1 - 4, look.straw, big)

  // Empty glass: a few streaks, so the cup reads as clear and not missing.
  for (let y = y0; y <= y1; y++) {
    const l = left(y)
    const r = right(y)
    for (let x = l + 1; x < r; x++) out.set(x, y, [232, 244, 248], 84)
    out.set(l, y, shade('white', 1))
    out.set(l + 1, y, shade('white', 3))
    out.set(r, y, shade('white', 0))
    if (y > y1 - 2) out.row(l, r, y, shade('white', 0))
    if (y > y0 + 3 && y < y1 - 3 && (y - y0) % 23 < 15) out.set(l + 3, y, shade('white', 2))
  }

  // Liquids.
  let floor = y1 - 1
  look.layers.forEach((layer, index) => {
    const height = layer.amount * full
    const top = floor - height
    const next = look.layers[index + 1]
    for (let y = Math.ceil(top); y <= Math.round(floor); y++) {
      const l = left(y) + 1
      const r = right(y) - 1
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
        const light = t < 0.1 ? 0.8 : t < 0.2 ? 0.4 : t > 0.9 ? -1.2 : t > 0.76 ? -0.6 : 0
        const depth = ((y - y0) / shape.height - 0.5) * -0.6
        const cloud = (noise(x * 0.13, y * 0.09, index * 7 + 1) - 0.5) * 0.9
        out.set(x, y, shade(use.ramp, use.tone + light + depth + cloud))
      }
    }
    floor = top - 0.01
  })

  const wall = total > 0 ? surface : y0 + 4
  if (look.stripes) {
    for (let y = wall; y < y1 - 1; y++) {
      const l = left(y) + 1
      const r = right(y) - 1
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        const drip = noise(t * 9, y * 0.03, 21)
        const reach = 1 - (y - wall) / (y1 - wall)
        const wanted = 0.43 * look.stripes.amount
        if (drip < wanted - reach * 0.05 || (y1 - y < 14 && drip < wanted + 0.25))
          out.set(x, y, shade(look.stripes.ramp, 1.6 + (drip < wanted * 0.75 ? -0.7 : 0.6) + (t < 0.15 ? 0.6 : 0)))
      }
    }
  }

  if (look.swirl) {
    for (let y = wall + 1; y < y1 - 1; y++) {
      const l = left(y) + 1
      const r = right(y) - 1
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        // Broad diagonal ribbons that thin out and break like cream smeared around the wall.
        const bend = noise(t * 2.6, y * 0.045, 9) * 5.5
        const band = Math.sin(y * (big ? 0.14 : 0.28) + t * 3.4 + bend)
        const edge = 1 - look.swirl.amount * 1.25
        if (band > edge) {
          const rim = band - edge
          const light = t < 0.16 ? 0.7 : t > 0.82 ? -0.9 : 0
          out.set(x, y, shade(look.swirl.ramp, look.swirl.tone + light + (rim < 0.12 ? -0.8 : rim > 0.6 ? 0.7 : 0)))
        }
      }
    }
  }

  paintBottom(out, look, left, right, y1, big)

  for (let i = 0; i < (look.ice ?? 0) && total > 0; i++) {
    const size = big ? 11 : 5
    const col = i % 3
    const y = surface + 2 + Math.floor(i / 3) * (size + 2) + Math.round(hash(i, 2) * 4)
    const span = right(y) - left(y) - size - 4
    const x = left(y) + 2 + Math.round((col / 2) * span + (hash(i, 5) - 0.5) * 3)
    if (y + size < y1 - 4) paintIce(out, x, y, size)
  }

  if (look.froth && total > 0) {
    const rows = Math.round(look.froth * (big ? 6 : 3))
    const top = look.layers[look.layers.length - 1]!
    for (let y = surface; y < surface + rows; y++)
      for (let x = left(y) + 1; x < right(y); x++)
        if (y < surface + rows - 2 || hash(x >> 1, y) > 0.4) out.set(x, y, shade(top.ramp, hash(x >> 1, y >> 1, 4) > 0.66 ? 9 : top.tone + 1.4))
  }

  let crown = surface
  if (look.foam) {
    const depth = Math.max(2, Math.round(look.foam.amount * shape.height * 0.2))
    crown = Math.max(y0 + 1, surface - Math.round(depth * 0.5))
    for (let y = crown; y < crown + depth + 5; y++) {
      const l = left(y) + 1
      const r = right(y) - 1
      for (let x = l; x <= r; x++) {
        const t = (x - l) / (r - l)
        if (y > crown + depth + (noise(x * 0.22, 0, 31) - 0.35) * 7) continue
        out.set(x, y, shade(look.foam.ramp, look.foam.tone + (t > 0.8 ? -1 : t < 0.12 ? 0.5 : 0) + (noise(x * 0.2, y * 0.25, 8) - 0.5)))
      }
    }
  }

  if (look.dust) {
    const rise = look.dust.dome ? (big ? 13 : 6) : big ? 2 : 1
    const base = Math.min(crown, y0 + (look.dust.dome ? 2 : shape.height)) + 1
    for (let y = base - rise; y <= base + (big ? 2 : 1); y++) {
      const up = Math.max(0, (base - y) / rise)
      const reach = look.dust.dome ? Math.sqrt(Math.max(0, 1 - up * up)) : 1
      const l = cx - half(Math.max(y0, y)) * reach + 1
      const r = cx + half(Math.max(y0, y)) * reach - 1
      for (let x = Math.ceil(l); x <= r; x++) {
        const t = (x - l) / Math.max(1, r - l)
        if ((y === base - rise || y > base) && hash(x, y, 12) < 0.35) continue
        const grain = hash(x >> 1, y, 13)
        out.set(x, y, shade(look.dust.ramp, look.dust.tone + (grain > 0.72 ? 1 : grain < 0.25 ? -1 : 0) + (t > 0.72 ? -0.7 : t < 0.3 ? 0.4 : 0)))
      }
    }
  }

  if (look.garnish) paintGarnish(out, look, cx, Math.min(crown, y0 + 4), half(y0), big)

  // The front of the glass: printed stamp, rim and one long highlight.
  const logo = big ? LOGO : LOGO_SMALL
  const stampY = Math.round(y0 + shape.height * 0.3)
  if (total > 0.55) out.stamp(Math.round(cx - logo[0]!.length / 2), stampY, logo, { '#': shade('ink', 1) })
  for (let y = y0 + 5; y < y1 - 6; y++) {
    const gap = (y - y0) % (big ? 31 : 17)
    if (gap > (big ? 21 : 11)) continue
    out.set(left(y) + (big ? 4 : 2), y, shade('white', 3))
    if (big && gap > 3 && gap < 17) out.set(left(y) + 5, y, shade('white', 2))
  }
  const l = left(y0)
  const r = right(y0)
  if (look.sealed) {
    out.row(l, r, y0 - 2, shade('white', 3))
    out.row(l - 1, r + 1, y0 - 1, shade('white', 2))
    out.row(l - 1, r + 1, y0, shade('white', 1))
    out.row(l + 3, l + Math.round(shape.top * 0.4), y0 - 1, shade('white', 3))
  } else {
    out.row(l - 1, r + 1, y0, shade('white', 2))
    out.row(l, r, y0 + 1, shade('white', 1))
    out.row(l + 2, l + Math.round(shape.top * 0.35), y0, shade('white', 3))
  }
}

function paintStraw(out: Pixels, x: number, y0: number, y1: number, ramp: Ramp, big: boolean) {
  const w = big ? 4 : 2
  for (let y = Math.max(0, y0); y < y1; y++) {
    const lean = Math.round((y1 - y) * 0.09)
    for (let i = 0; i < w; i++) out.set(x + lean + i, y, shade(ramp, i === 0 ? 4 : i === w - 1 ? 1 : 3))
  }
}

function paintIce(out: Pixels, x: number, y: number, size: number) {
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const corner = (i === 0 || i === size - 1) && (j === 0 || j === size - 1)
      if (corner) continue
      const edge = i === 0 || j === 0 ? 3 : i === size - 1 || j === size - 1 ? 0 : -1
      // The middle stays clear so the drink shows through the cube.
      if (edge >= 0 && !(edge === 0 && (i + j) % 5 === 0)) out.set(x + i, y + j, shade('white', edge === 3 ? 2 : 0))
      else if (size > 6 && ((i === 2 && j > 1 && j < 6) || (j === 2 && i > 1 && i < 5))) out.set(x + i, y + j, shade('white', 3))
    }
}

type Edge = (y: number) => number

function paintBottom(out: Pixels, look: CupLook, left: Edge, right: Edge, y1: number, big: boolean) {
  let base = y1 - 2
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
        paintPiece(out, kind, Math.min(jx, right(jy + size - 1) - size), jy, size, hash(Math.round(x), row, 9))
      }
    }
    base -= rows * (size - 0.6) + 1
  }
}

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

function paintPiece(out: Pixels, kind: keyof typeof PIECES, x: number, y: number, size: number, pick: number) {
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

function paintGarnish(out: Pixels, look: CupLook, cx: number, y: number, half: number, big: boolean) {
  const kind = look.garnish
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
  if (kind === 'brulee' || kind === 'sugar') {
    const char = look.char ?? (kind === 'brulee' ? 1 : 0)
    const deep = big ? 6 : 3
    for (let x = Math.round(cx - half + 1); x <= cx + half - 1; x++)
      for (let j = -1; j < deep; j++) {
        const n = noise(x * 0.25, j * 0.4, 14)
        if ((j === -1 || j === deep - 1) && n < 0.5) continue
        // Caramel spreads in patches until it closes into one glassy crust.
        const melted = noise(x * 0.18, j * 0.3, 27) * 0.75 + 0.2 < char
        if (!melted) out.set(x, y + j, shade('wall', 3 + n * 3))
        else if (look.hot && n > 0.42 && j > 0) out.set(x, y + j, shade('mango', n > 0.62 ? 4 : 3))
        else if (j === 0 && x < cx + half * 0.3 && n > 0.35) out.set(x, y + j, shade('mango', 4))
        else out.set(x, y + j, shade('cha', (n > 0.6 ? 0 : 1) + (j <= 1 ? 1 : 0) - Math.max(0, char - 1.1) * 4))
      }
  }
}
