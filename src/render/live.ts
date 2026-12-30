import { MARGIN, paintPiece, type CupLook, type CupShape, type Layer, type Piece } from './cup'
import { Drink, type Cube, type Pour } from './drink'
import { cubeView, ICE, LEAN } from './ice'
import { shade, type RGB } from './palette'
import { hash, noise, type Pixels } from './pixels'

const blend = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! * (1 - t) + b[i]! * t)) as unknown as RGB
const white = shade('white', 3)
/** Seconds between one cube and the next. */
const GAP = 0.075

/**
 * What goes on inside a cup of the shop. The rules say how much of everything there is; this makes it get there the way
 * it would: a stream that falls, a new liquid that plunges into the one below and rises again, pearls that sink, and ice
 * that tumbles in and goes round. When it is calm it looks exactly like the drink the rules describe.
 */
export class Live extends Drink {
  /** What lies at the bottom by now. Pieces that still sink are not counted. */
  bottom: CupLook['bottom'] = []
  private layers: Layer[] = []
  /** The incoming liquid is visible even before it has reached the first layer. */
  streamTone?: Pick<Layer, 'ramp' | 'tone'>
  private wanted: CupLook | null = null
  private waiting: { in: number; x: number; z: number; vx: number; vy: number }[] = []
  private sinking: { kind: Piece; x: number; y: number; z: number; vy: number; pick: number }[] = []
  /** Seconds since the last liquid went in. */
  private still = 9

  constructor(readonly cup: CupShape) {
    super(cup, MARGIN.top, cup.top > 90 ? 21 : cup.top > 40 ? 13 : 6, 0, cup.top > 40 ? 7 : 4)
    this.fall = 150
  }

  protected override get mixing() {
    return this.layers.length > 1 && this.still < 5
  }

  /** Nothing to see but a slow bobbing. */
  get calm() {
    return this.whirl < 0.2 && this.still > 3 && !this.waiting.length && !this.sinking.length && !this.beads.length
  }

  /** Whether what is poured has reached the cup yet. */
  get landed() {
    return this.landing !== null
  }

  /** Follows the rules' cup. The first look is taken over at once. Later changes happen before your eyes. */
  show(look: CupLook) {
    const first = !this.wanted
    this.wanted = look
    const { layers } = look
    const total = layers.reduce((sum, l) => sum + l.amount, 0)
    if (layers.length !== this.layers.length) this.fluid.milk.fill(layers.length > 1 ? 0 : 1)
    this.layers = layers
    const rows = total * this.brim
    if (Math.abs(rows - this.level) > 0.01) {
      this.level = rows
      const { fluid } = this
      const old = fluid.rows
      fluid.fill(rows)
      // What is new comes in tongues, not as a flat sheet.
      for (let y = old; y < fluid.rows; y++) for (let x = 0; x < fluid.w; x++) fluid.milk[y * fluid.w + x] = noise(x * 0.17, y * 0.2 + this.clock, 5) > 0.42 ? 1 : 0.1
      if (layers.length < 2) this.fluid.milk.fill(1)
    }
    const before = (this.bottom ?? []).reduce((n, b) => n + b.scoops, 0)
    const now = (look.bottom ?? []).reduce((n, b) => n + b.scoops, 0)
    if (first || now < before || this.brim < 40) this.settleBottom()
    else if (now > before && !this.sinking.length) {
      const kind = look.bottom!.find((b) => b.scoops > ((this.bottom ?? []).find((o) => o.kind === b.kind)?.scoops ?? 0))?.kind ?? look.bottom!.at(-1)!.kind
      for (let i = 0; i < 20; i++) {
        const a = hash(i, now * 10, 3) * Math.PI * 2
        const out = Math.sqrt(hash(i, 4)) * this.half(this.level) * 0.7
        this.sinking.push({ kind, x: Math.cos(a) * out, z: Math.sin(a) * out, y: Math.max(this.level, this.shape.height * 0.8) + hash(i, 5) * 26, vy: -120, pick: hash(i, 6) })
      }
    }
    const ice = look.ice ?? 0
    const have = this.cubes.length + this.waiting.length
    if (ice < have) {
      this.waiting.length = 0
      this.cubes.length = Math.min(this.cubes.length, ice)
      this.jolt(0.6)
    } else if (first) {
      // Ice that was already there floats where it belongs, without a splash.
      for (let i = 0; i < ice; i++) this.place(i, ice)
      this.settle(1)
      for (let i = 0; i < 40; i++) this.ice(1 / 60)
    } else for (let i = have; i < ice; i++) this.waiting.push({ in: (i - have) * GAP, x: (hash(i, 51) - 0.5) * this.cube, z: (hash(i, 52) - 0.5) * this.cube, vx: (hash(i, 53) - 0.5) * 60, vy: -150 })
  }

  /** Seconds before the ice of the next helping reaches the rim, while it is still flying there. */
  delayIce(seconds: number) {
    for (const w of this.waiting) w.in += seconds
  }

  private place(i: number, all: number) {
    const a = (i / Math.max(1, Math.min(4, all))) * Math.PI * 2
    this.drop(Math.cos(a) * this.half(9) * 0.5, Math.sin(a) * this.half(9) * 0.5, 0, 0)
    const c = this.cubes.at(-1)!
    Object.assign(c, { y: Math.max(this.bed + this.cube, this.level * 0.9 - Math.floor(i / 4) * this.cube), wet: true, spin: 0, pitch: hash(i, 8) * 0.3, roll: hash(i, 9) * 0.3 })
  }

  private settleBottom() {
    this.sinking.length = 0
    this.bottom = this.wanted?.bottom
    this.bed = Math.min(this.shape.height * 0.4, (this.bottom ?? []).reduce((n, b) => n + b.scoops, 0) * (this.brim > 40 ? 7 : 3))
  }

  /** A knock from outside: the cup was put down, or moved. */
  jolt(force: number) {
    this.bump(46 * force)
    this.whirl = Math.max(this.whirl, 3.2 * force)
  }

  /** Something small fell in at the middle. */
  plop(force = 1) {
    this.poke(0, 0, -60 * force, 3)
  }

  protected override tick(dt: number, pour: Pour | null) {
    this.still = pour ? 0 : this.still + dt
    if (pour && this.cubes.length) this.whirl = Math.min(3.4, this.whirl + 5 * dt)
    for (const w of this.waiting) w.in -= dt
    this.waiting = this.waiting.filter((w) => {
      if (w.in > 0) return true
      this.drop(w.x, w.z, w.vx, w.vy)
      if (this.level > 4) this.whirl = Math.max(this.whirl, 4.6)
      return false
    })
    super.tick(dt, pour)
    if (!this.sinking.length) return
    for (const s of this.sinking) {
      const under = s.y < this.level
      s.vy += under ? (-64 - s.vy) * Math.min(1, dt * 9) : -760 * dt
      if (under !== s.y + s.vy * dt < this.level) this.poke(s.x, s.z, -26, 2)
      s.y += s.vy * dt
      if (under) s.x += Math.sin(this.clock * 9 + s.pick * 20) * 9 * dt
      const room = Math.max(1, this.half(Math.max(0, Math.min(s.y, this.shape.height))) - 5)
      const out = Math.hypot(s.x, s.z)
      if (out > room) [s.x, s.z] = [(s.x * room) / out, (s.z * room) / out]
    }
    this.sinking = this.sinking.filter((s) => s.y > this.bed + 2)
    if (!this.sinking.length) this.settleBottom()
  }

  /** The newest liquid is a cloud in the older ones until it has found its place above them. */
  protected override mingle(dt: number) {
    const { fluid, layers } = this
    if (layers.length < 2 || this.level < 6) return
    const owed = layers.at(-1)!.amount * this.brim - fluid.amount()
    if (owed > 0.02 && this.still < 0.5) {
      const x = (this.landing?.x ?? 0) + Math.sin(this.clock * 11) * 2
      fluid.add(this.column(x, this.level), this.level - 6, 3, Math.min(owed, 60 * dt))
      fluid.stir(this.column(x, this.level), this.level - 9, 4, Math.sin(this.clock * 7) * 24, -64, 0.3)
    }
    fluid.weight = this.still < 0.1 ? 60 : -90
    fluid.blend = 0.5
    this.settle(this.still < 0.1 ? 0.25 * dt : Math.min(1, 1.1 * this.still * dt))
  }

  /** Moves every part towards the layers as they will stay. */
  private settle(share: number) {
    const { fluid, layers } = this
    if (layers.length < 2) return void fluid.milk.fill(1, 0, fluid.rows * fluid.w)
    const line = layers.slice(0, -1).reduce((sum, l) => sum + l.amount, 0) * this.brim
    for (let y = 0; y < fluid.rows; y++)
      for (let x = 0; x < fluid.w; x++) {
        const at = y * fluid.w + x
        fluid.milk[at]! += ((y > line + this.curl(x, y, 7) ? 1 : 0) - fluid.milk[at]!) * share
      }
  }

  /** Two liquids meet in slow curls. */
  private curl(x: number, y: number, seed: number) {
    return (noise(x * 0.16, y * 0.11, seed) - 0.5) * (this.brim > 40 ? 12 : 5)
  }

  protected override chill() {
    if (this.sweat.length < 15) super.chill()
    else this.sweat = this.sweat.slice(1)
  }

  /** The colour of the drink at a place inside: `u` from -1 to 1 across, `y` up from the floor. */
  private colour(u: number, y: number, light: number): RGB {
    const { layers, fluid } = this
    const top = layers.at(-1)
    if (!top) return shade('white', 2)
    const x = ((u + 1) / 2) * (fluid.w - 1)
    const fresh = layers.length > 1 ? fluid.milk[Math.max(0, Math.min(fluid.rows - 1, Math.round(y))) * fluid.w + Math.max(0, Math.min(fluid.w - 1, Math.round(x)))]! : 1
    const own = () => shade(top.ramp, top.tone + light)
    if (fresh > 0.56) return own()
    let line = 0
    let old = layers[0]!
    for (let i = 0; i < layers.length - 1; i++) {
      if (i && y > line + this.curl(x, y, i + 11)) old = layers[i]!
      line += layers[i]!.amount * this.brim
    }
    const below = shade(old.ramp, old.tone + light)
    return fresh > 0.36 ? blend(below, own(), 0.6) : fresh > 0.2 ? blend(below, own(), 0.3) : below
  }

  /** The drink through the front of the cup. */
  paintBody(out: Pixels, cx: number, floor: number) {
    if (this.level < 0.5) return
    for (let y = 0; y <= this.level + 4; y++) {
      const h = this.half(y) + 1
      for (let x = Math.ceil(-h); x <= h; x++) {
        const u = x / h
        const front = Math.sqrt(Math.max(0, 1 - u * u))
        if (y > this.level + this.bob(u, front) * 0.6) continue
        const t = (u + 1) / 2
        // A round body: a lit band left of the middle, shade on the right and a thin light edge at the far side.
        const light = t < 0.07 ? -0.4 : t < 0.2 ? 0.5 : t < 0.34 ? 0.9 : t > 0.95 ? -0.5 : t > 0.8 ? -1.3 : t > 0.64 ? -0.6 : 0
        const cloud = (noise(x * 0.13 + 40, y * 0.09 - this.clock * 0.1, 1) - 0.5) * 0.7
        out.set(cx + x, floor - y + Math.round(front * h * LEAN), this.colour(u, y, light + cloud - (y < 3 ? 0.8 : 0)))
      }
    }
  }

  paintSinking(out: Pixels, cx: number, floor: number) {
    for (const s of this.sinking) paintPiece(out, s.kind, Math.round(cx + s.x) - 2, Math.round(floor - s.y + s.z * LEAN) - 2, s.kind === 'small' ? 2 : 5, s.pick)
  }

  /** The surface from above, and all that floats in it, falls into it and jumps out of it. */
  paintInside(out: Pixels, cx: number, floor: number) {
    const { level } = this
    const r = this.half(level) + 1
    const top = this.layers.at(-1)
    if (level > 0.5 && top) {
      for (let x = -Math.floor(r); x <= r; x++) {
        const reach = Math.sqrt(Math.max(0, r * r - x * x))
        const from = floor - level - this.bob(x / r, -reach / r) * 0.6 - reach * LEAN
        const to = floor - level - this.bob(x / r, reach / r) * 0.6 + reach * LEAN
        for (let sy = Math.round(from); sy <= Math.round(to); sy++) {
          const v = to > from ? (((sy - from) / (to - from)) * 2 - 1) * (reach / r) : 0
          const u = x / r
          const slope = Math.max(-1.4, Math.min(2, (this.bob(u - 0.07, v - 0.08) - this.bob(u + 0.07, v + 0.08)) * 1.2))
          const edge = u * u + v * v > 0.86 ? (v < 0 ? -0.6 : 0.9) : 0
          // Streaks on the surface follow the liquid round.
          const turn = this.whirl > 0.6 && Math.sin(Math.atan2(v, u) * 2 + Math.hypot(u, v) * 5 - this.clock * this.whirl * 2) > 0.8 ? 0.8 : 0
          out.set(cx + x, sy, this.colour(u * 0.94, level - 2, 0.6 + edge + slope + turn))
        }
      }
      const tint = (up: number) => shade(top.ramp, top.tone + up)
      for (const b of this.bubbles) {
        const [x, y] = [cx + b.x, floor - b.y + Math.min(0.8, b.z / 26) * r * LEAN]
        if (b.size > 1 || hash(Math.round(b.z * 9), 2) > 0.4) out.set(x, y, tint(1.8))
      }
      if (this.brim > 40)
        for (const f of this.froth) {
          const [x, y] = [Math.round(cx + f.x), Math.round(floor - level - this.bob(f.x / r, f.z / r) * 0.6 + f.z * LEAN)]
          out.set(x, y, tint(2.6))
          if (f.size > 2) out.set(x + 1, y, tint(1.6))
        }
    }
    const order = [...this.cubes].sort((a, b) => a.z - b.z)
    let poured = false
    for (const c of order) {
      if (!poured && c.z > -4) poured = this.paintFall(out, cx, floor)
      this.paintIce(out, c, cx, floor)
    }
    if (!poured) this.paintFall(out, cx, floor)
    if (top) for (const b of this.beads) for (let j = 0; j < b.size; j++) out.set(cx + b.x, floor - b.y + b.z * LEAN + j, shade(top.ramp, top.tone + 1.4 - j))
  }

  private paintIce(out: Pixels, c: Cube, cx: number, floor: number) {
    const view = cubeView(this.cube, c.yaw, c.pitch, c.roll)
    const mid = (view.size - 1) / 2
    const [px, py] = [Math.round(cx + c.x) - mid, Math.round(floor - c.y + c.z * LEAN) - mid]
    const r = Math.max(1, this.half(this.level))
    for (let j = 0; j < view.size; j++)
      for (let i = 0; i < view.size; i++) {
        const at = j * view.size + i
        const lit = view.lit[at]!
        if (lit > 5) continue
        const [sx, sy] = [px + i, py + j]
        const [up, near] = [c.y + view.up[at]!, c.z + view.near[at]!]
        const x = sx - cx
        const surface = this.level > 1 ? this.level + this.bob(x / r, near / r) * 0.6 : 0
        const dry = ICE[Math.max(0, Math.min(4, Math.round(lit + 1.4)))]!
        if (up >= surface) {
          out.set(sx, sy, dry)
          continue
        }
        const k = (sy * out.width + sx) * 4
        if (sx < 0 || sx >= out.width || out.data[k + 3] !== 255) continue
        const wall = Math.sqrt(Math.max(0, this.half(up) ** 2 - x * x))
        const depth = Math.min(Math.max(0, wall - near) * 1.1, ((surface - up) * 1.1) / LEAN)
        // Seen through the drink in three clear steps, brightest just behind the wall.
        const seen = depth < 5 ? 0.62 : depth < 12 ? 0.38 : depth < 22 ? 0.18 : 0
        if (seen) out.set(sx, sy, blend([out.data[k]!, out.data[k + 1]!, out.data[k + 2]!], dry, seen * (lit > 1.5 ? 1 : lit > 0.6 ? 0.62 : 0.3)))
      }
  }

  /** The stream, in the colour of what is being poured. */
  private paintFall(out: Pixels, cx: number, floor: number) {
    const top = this.streamTone ?? this.layers.at(-1)
    if (!top) return true
    const { links } = this
    for (let k = 0; k < links.length; k++) {
      const [a, b] = [links[k]!, links[k + 1]]
      const joined = b && !b.first && b.y - a.y < 26
      const wide = (w: number, v: number) => Math.max(2, w * Math.pow(46 / Math.max(46, -v), 0.3))
      const [y0, y1] = joined ? [a.y, b.y] : [a.y, a.y + 3]
      for (let y = Math.max(y0, this.floorAt(a.x)); y <= y1; y++) {
        const t = joined ? (y - a.y) / Math.max(0.01, b.y - a.y) : 0
        const x = joined ? a.x + (b.x - a.x) * t : a.x
        const w = Math.max(1, Math.round((joined ? wide(a.width, a.vy) * (1 - t) + wide(b.width, b.vy) * t : 2) + Math.sin(y * 0.24 + this.clock * 31) * 0.6))
        const left = Math.round(cx + x - w / 2)
        const sy = Math.round(floor - y - 4 * LEAN)
        for (let i = 0; i < w; i++) {
          const across = w < 2 ? 0.4 : i / (w - 1)
          const glint = across < 0.4 && noise(y * 0.07 + this.clock * 13, 2, 8) > 0.42
          out.set(left + i, sy, shade(top.ramp, top.tone + (across > 0.8 ? -0.9 : glint ? 1.6 : across < 0.45 ? 0.7 : 0)))
        }
      }
    }
    return true
  }

  /** Cold drops on the outside. */
  paintSweat(out: Pixels, cx: number, floor: number) {
    if (this.brim < 40) return
    for (const s of this.sweat) {
      const r = this.half(s.y) + 1
      const x = Math.round(cx + Math.sin(s.a) * r * 0.94)
      const y = Math.round(floor - s.y + Math.cos(s.a) * r * LEAN)
      const k = (y * out.width + x) * 4
      if (out.data[k + 3] !== 255) continue
      const under: RGB = [out.data[k]!, out.data[k + 1]!, out.data[k + 2]!]
      out.set(x, y, blend(under, white, 0.85))
      if (s.size > 1.8) out.set(x, y + 1, blend(under, white, 0.45))
    }
  }
}
