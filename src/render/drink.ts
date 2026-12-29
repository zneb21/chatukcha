import { Fluid } from './fluid'
import { cubeView, ICE, LEAN } from './ice'
import { PALETTE, shade, type RGB } from './palette'
import { hash, noise, type Pixels } from './pixels'

export interface Glass {
  top: number
  bottom: number
  height: number
}

/** The big glass of the loading screen. */
export const TUMBLER: Glass = { top: 88, bottom: 66, height: 106 }
/** Thickness of the glass under the drink, and the space the picture keeps around it. */
export const BASE = 6
const SIDE = 7
const FOOT = 24
const GRAVITY = 760

const blend = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! * (1 - t) + b[i]! * t)) as unknown as RGB
const { cha, wall, white } = PALETTE
/** From strong tea to pure milk. */
const TEA: RGB[] = [...cha, blend(cha[4]!, wall[4]!, 0.55), wall[4]!, wall[5]!]
/** How milky a mix looks. A little milk goes a long way. */
const toneOf = (milk: number) => 1.75 + 5.15 * Math.pow(Math.max(0, milk), 0.74)
/** One at zero, and gently down to nothing at `wide`. */
const hill = (x: number, wide: number) => (Math.abs(x) < wide ? (1 - (x / wide) ** 2) ** 2 : 0)
const ink = (tone: number) => TEA[Math.max(0, Math.min(TEA.length - 1, Math.round(tone)))]!

export interface Cube {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  pitch: number
  roll: number
  spin: number
  wet: boolean
}
interface Bead {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  size: number
  milk: boolean
  age: number
}
interface Link {
  x: number
  y: number
  vx: number
  vy: number
  width: number
  milk: boolean
  /** The first piece after a pause has nothing before it to hang on to. */
  first: boolean
}

/** Where liquid leaves a jug: from the middle of the glass, and above the floor of the drink. */
export interface Pour {
  x: number
  y: number
  width: number
  milk: boolean
}

/**
 * A drink that is made before your eyes. Ice falls, knocks together and floats; the stream has weight; the surface
 * carries waves; milk sinks in clouds. Lengths are pixels and seconds, `y` counts up from the floor of the drink
 * and `z` comes towards us.
 */
export class Drink {
  readonly width: number
  readonly height: number
  /** Where the middle of the base is in the picture. */
  readonly foot: { x: number; y: number }
  readonly fluid: Fluid
  readonly cubes: Cube[] = []
  /** Height of the drink, and how high it can stand. */
  level = 0
  readonly brim: number
  protected milk = 0
  protected links: Link[] = []
  protected beads: Bead[] = []
  protected bubbles: Bead[] = []
  protected froth: { x: number; z: number; size: number; life: number; cream: boolean }[] = []
  protected sweat: { a: number; y: number; size: number; slide: number }[] = []
  protected wave: Float32Array
  protected speed: Float32Array
  protected readonly n: number
  /** The cells of the surface, each followed by its four neighbours. */
  protected readonly table: Int32Array
  protected clock = 0
  protected spare = 0
  protected count = 0
  protected landing: { x: number; force: number; milk: boolean } | null = null
  /** How fast everything in the glass goes round, in turns of the hand. It dies down by itself. */
  whirl = 0
  /** Speed at which liquid leaves the jug. */
  protected fall = 46
  /** Height of whatever lies at the bottom. Ice rests on it. */
  protected bed = 0
  /** The straw: how far it has come down (0 to 1) and where its foot is. */
  straw: { down: number; x: number; z: number } | null = null
  protected strawBefore = 0

  constructor(
    readonly shape: Glass = TUMBLER,
    readonly head = 96,
    readonly cube = 21,
    /** Thickness of the bottom, and the space that stays free under the rim. */
    readonly base = BASE,
    space = 9,
  ) {
    this.width = shape.top + SIDE * 2
    this.height = head + shape.height + FOOT
    this.foot = { x: Math.floor(this.width / 2), y: head + shape.height - 1 }
    this.brim = shape.height - base - space
    this.fluid = new Fluid(shape.top - 4, this.brim + 4)
    this.n = shape.top >> 1
    this.wave = new Float32Array(this.n * this.n)
    this.speed = new Float32Array(this.n * this.n)
    const { n } = this
    const mid = (n - 1) / 2
    const inside = (i: number, j: number) => Math.hypot(i - mid, j - mid) <= mid + 0.4
    const table: number[] = []
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        if (!inside(i, j)) continue
        const own = j * n + i
        table.push(own, ...([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([a, b]) => (inside(i + a, j + b) ? own + a + b * n : own)))
      }
    this.table = Int32Array.from(table)
  }

  /** Inner radius at a height. */
  half(y: number) {
    const { top, bottom, height } = this.shape
    return (bottom + ((top - bottom) * (y + this.base)) / height) / 2 - 2
  }

  /** How much tea and milk the glass holds, as parts of a full one. */
  hold(tea: number, milk: number) {
    this.milk = milk
    this.level = (tea + milk) * this.brim
    this.fluid.fill(this.level)
  }

  drop(x: number, z: number, vx = 0, vy = -60) {
    const k = this.cubes.length
    this.cubes.push({ x, y: this.shape.height + 4, z, vx, vy, vz: 0, yaw: hash(k, 1) * 6, pitch: hash(k, 2) * 6, roll: hash(k, 3) * 6, spin: 5 + hash(k, 4) * 5, wet: false })
  }

  /** A knock against the glass. */
  bump(force: number) {
    for (let i = 0; i < this.wave.length; i++) this.speed[i]! += (((i % this.n) / this.n) - 0.5) * force
    for (const c of this.cubes) {
      c.vx += (hash(this.count++, 7) - 0.5) * force
      c.vy += force * 0.25
    }
  }

  /** Whether anything inside still swirls. A calm drink costs nothing. */
  protected get mixing() {
    return true
  }

  step(dt: number, pour: Pour | null) {
    this.spare = Math.min(0.1, this.spare + dt)
    while (this.spare >= 1 / 60) {
      this.spare -= 1 / 60
      this.count++
      this.tick(1 / 60, pour)
      if (this.count % 2 === 0 && this.mixing) this.fluid.step(1 / 30)
    }
  }

  protected tick(dt: number, pour: Pour | null) {
    this.clock += dt
    this.flow(dt, pour)
    this.mingle(dt)
    this.ice(dt)
    this.whirl *= 1 - 0.75 * dt
    this.ripple()
    this.scatter(dt)
    this.chill()
  }

  /** The stream is a chain of small pieces, each falling on its own. It thins as it speeds up, and ends in drops. */
  protected flow(dt: number, pour: Pour | null) {
    const { links } = this
    if (pour) {
      const last = links.at(-1)
      const first = !last || last.y < pour.y - 40
      links.push({ x: pour.x, y: pour.y, vx: -6, vy: -this.fall, width: pour.width, milk: pour.milk, first })
    }
    this.landing = null
    for (const link of links) {
      link.vy -= GRAVITY * dt
      link.x += link.vx * dt
      link.y += link.vy * dt
    }
    while (links.length && links[0]!.y < this.floorAt(links[0]!.x)) {
      const gone = links.shift()!
      if (links[0]) links[0].first ||= gone.first && links[0].y > this.level + 30
      this.land(gone)
    }
  }

  /** The first thing a stream meets at `x`: the drink, or a cube that sticks out of it. */
  protected floorAt(x: number) {
    let top = this.level
    for (const c of this.cubes) if (Math.abs(c.x - x) < this.cube * 0.45 && Math.abs(c.z + 4) < this.cube * 0.5) top = Math.max(top, c.y + this.cube * 0.4)
    return top
  }

  protected land(link: Link) {
    const force = Math.min(1, -link.vy / 420) * (link.width / 7)
    const x = Math.max(-this.half(this.level) + 6, Math.min(this.half(this.level) - 6, link.x))
    this.landing = { x, force, milk: link.milk }
    this.poke(x, -4, -34 * force, 2)
    if (this.level > 6) this.fluid.stir(this.column(x, this.level), this.level - 5, 7, link.vx, link.vy * (link.milk ? 0.3 : 0.42), 0.35)
    const k = this.count
    const top = this.floorAt(x)
    if (hash(k, 11) < 0.55 * force + 0.1) {
      const a = hash(k, 12) * Math.PI * 2
      const out = 18 + hash(k, 13) * 46
      this.beads.push({ x, y: top + 1, z: -4, vx: Math.cos(a) * out, vz: Math.sin(a) * out, vy: 62 + hash(k, 14) * 96 * force, size: hash(k, 15) > 0.72 ? 2 : 1, milk: link.milk, age: 0 })
    }
    if (!link.milk && this.level > 4 && hash(k, 22) < 0.5 * force) this.foam(x + (hash(k, 23) - 0.5) * 16, -4 + (hash(k, 24) - 0.5) * 16)
    if (this.level > 8 && hash(k, 16) < 0.6) this.bubbles.push({ x: x + (hash(k, 17) - 0.5) * 8, y: this.level - 4 - hash(k, 18) * 10, z: hash(k, 19) * 26, vx: (hash(k, 20) - 0.5) * 30, vy: -70 * force, vz: 0, size: hash(k, 21) > 0.6 ? 2 : 1, milk: false, age: 0 })
  }

  protected foam(x: number, z: number) {
    if (this.froth.length >= 120) return
    const k = this.count
    this.froth.push({ x, z, size: 1.45 + hash(k, 32) * 1.9, life: 3 + hash(k, 33) * 10, cream: this.milk > 0.03 })
  }

  protected column(x: number, y: number) {
    return ((x / this.half(Math.max(0, y)) + 1) / 2) * this.fluid.w
  }

  protected mingle(dt: number) {
    const { fluid } = this
    const owed = this.milk * this.brim - fluid.amount()
    if (owed > 0.02 && this.level > 6) {
      // It goes in where the stream lands, deeper than the surface, and the column sways a little.
      const x = (this.landing?.x ?? this.straw?.x ?? 8) + Math.sin(this.clock * 11) * 2.5
      fluid.add(this.column(x, this.level), this.level - 8, 3.6, Math.min(owed, 26 * dt))
      fluid.stir(this.column(x, this.level), this.level - 12, 5, Math.sin(this.clock * 7) * 34, -88, 0.3)
    } else if (owed < -0.02) fluid.thin(1 + owed / fluid.amount())
    // Fresh milk is heavy and falls in clouds. What is left at the end stays up as a creamy top.
    fluid.weight = this.landing?.milk ? 150 : this.straw ? -10 : 60
    fluid.blend = this.straw ? 3.3 : 0.8
    if (!this.straw) return
    const vx = (this.straw.x - this.strawBefore) / dt
    this.strawBefore = this.straw.x
    if (Math.abs(vx) > 4 && Math.abs(vx) < 900)
      for (let y = 6; y < this.level; y += 9) fluid.stir(this.column(this.straw.x, y), y, 5, vx * 0.85, Math.sin(this.clock * 9 + y * 0.09) * 60, 0.4)
    if (this.straw.down >= 1) fluid.even(Math.min(1, Math.abs(vx) / 90) * dt * 1.5)
    if (this.straw.down >= 1 && Math.abs(vx) > 20) this.poke(this.straw.x, this.straw.z, Math.min(30, Math.abs(vx)) * 0.35, 1)
  }

  protected ice(dt: number) {
    const { cubes, cube, level } = this
    const r = cube * 0.57
    for (const c of cubes) {
      const under = Math.max(0, Math.min(1, (level - c.y + cube / 2) / cube))
      c.vy -= GRAVITY * dt
      if (under > 0) {
        if (!c.wet) {
          c.wet = true
          if (c.vy < -90) this.splash(c)
        }
        c.vy += GRAVITY * 1.13 * under * dt
        const stream = this.fluid.flow(this.column(c.x, c.y), Math.min(c.y, level - 3))
        const drag = 1 - Math.exp(-dt * 4.2 * under)
        c.vx += (stream.x * 0.5 - c.vx) * drag
        c.vy += (stream.y * 0.32 - c.vy) * drag
        c.vz -= c.vz * drag
        if (this.whirl > 0.05) {
          // Round and round, a little slower at the edge, each cube turning on itself as it goes.
          const pull = 1 - Math.exp(-dt * 6 * under)
          c.vx += (-c.z * this.whirl - c.vx) * pull
          c.vz += (c.x * this.whirl - c.vz) * pull
          c.yaw += this.whirl * 1.3 * dt
        }
        c.yaw += (stream.x * 0.008 + Math.sin(this.clock * 0.9 + c.z) * 0.1) * dt * 2
        c.spin *= 1 - dt * 4 * under
      }
      c.x += c.vx * dt
      c.y += c.vy * dt
      c.z += c.vz * dt
      c.pitch += c.spin * dt
      c.roll += c.spin * 0.7 * dt
    }
    for (let round = 0; round < 4; round++) {
      for (let i = 0; i < cubes.length; i++)
        for (let j = i + 1; j < cubes.length; j++) {
          const [a, b] = [cubes[i]!, cubes[j]!]
          const d = [b.x - a.x, b.y - a.y, b.z - a.z] as const
          const gap = Math.hypot(...d) || 0.01
          if (gap >= r * 2) continue
          const [nx, ny, nz] = [d[0] / gap, d[1] / gap, d[2] / gap]
          const push = (r * 2 - gap) * 0.42
          a.x -= nx * push
          a.y -= ny * push
          a.z -= nz * push
          b.x += nx * push
          b.y += ny * push
          b.z += nz * push
          const hit = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz
          if (hit >= 0) continue
          const k = hit * 0.58
          a.vx += nx * k
          a.vy += ny * k
          a.vz += nz * k
          b.vx -= nx * k
          b.vy -= ny * k
          b.vz -= nz * k
          this.rest(a)
          this.rest(b)
        }
      for (const c of cubes) {
        const floor = this.bed + cube * 0.5
        if (c.y < floor) {
          c.y = floor
          if (c.vy < 0) c.vy *= -0.22
          c.vx *= 0.86
          c.vz *= 0.86
          this.rest(c)
        }
        const room = this.half(Math.min(c.y, this.shape.height)) - r * 0.93
        const out = Math.hypot(c.x, c.z)
        if (out <= room) continue
        const [nx, nz] = [c.x / out, c.z / out]
        c.x = nx * room
        c.z = nz * room
        const hit = c.vx * nx + c.vz * nz
        if (hit > 0) {
          c.vx -= nx * hit * 1.3
          c.vz -= nz * hit * 1.3
        }
      }
    }
  }

  /** A cube that touches something soon lies on one of its faces. */
  protected rest(c: Cube) {
    c.spin *= 0.9
    const quarter = Math.PI / 2
    const lean = hash(Math.round(c.z * 3), 5) * 0.3 - 0.15
    for (const k of ['pitch', 'roll'] as const) c[k] += (Math.round(c[k] / quarter) * quarter + lean - c[k]) * 0.05
  }

  protected splash(c: Cube) {
    this.poke(c.x, c.z, -90, 4)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      this.beads.push({ x: c.x + Math.cos(a) * 8, y: this.level + 1, z: c.z + Math.sin(a) * 8, vx: Math.cos(a) * 46, vz: Math.sin(a) * 46, vy: 70 + hash(this.count, i) * 90, size: i % 3 ? 1 : 2, milk: false, age: 0 })
    }
  }

  /** Moves the surface at one spot. */
  protected poke(x: number, z: number, force: number, size: number) {
    if (this.level < 2) return
    const { n } = this
    const r = this.half(this.level)
    const [cx, cz] = [((x / r + 1) / 2) * n, ((z / r + 1) / 2) * n]
    for (let j = Math.max(0, Math.floor(cz - size)); j <= Math.min(n - 1, cz + size); j++)
      for (let i = Math.max(0, Math.floor(cx - size)); i <= Math.min(n - 1, cx + size); i++) if (Math.hypot(i - cx, j - cz) <= size) this.speed[j * n + i]! += force * 0.06
  }

  protected ripple() {
    const { table: t, wave, speed } = this
    for (let k = 0; k < t.length; k += 5) {
      const at = t[k]!
      const own = wave[at]!
      speed[at] = (speed[at]! + (wave[t[k + 1]!]! + wave[t[k + 2]!]! + wave[t[k + 3]!]! + wave[t[k + 4]!]! - own * 4) * 0.2 - own * 0.006) * 0.965
    }
    for (let i = 0; i < wave.length; i++) wave[i] = Math.max(-5, Math.min(5, wave[i]! + speed[i]!))
  }

  protected bob(u: number, v: number) {
    const { n } = this
    const i = Math.max(0, Math.min(n - 1, Math.round(((u + 1) / 2) * (n - 1))))
    const j = Math.max(0, Math.min(n - 1, Math.round(((v + 1) / 2) * (n - 1))))
    return this.wave[j * n + i]!
  }

  protected scatter(dt: number) {
    const { level } = this
    this.beads = this.beads.filter((b) => {
      b.age += dt
      b.vy -= GRAVITY * 0.62 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.z += b.vz * dt
      const room = this.half(Math.max(0, Math.min(b.y, this.shape.height))) - 1
      const out = Math.hypot(b.x, b.z)
      if (out > room && b.y < this.shape.height) {
        b.x *= room / out
        b.z *= room / out
        b.vx *= -0.3
        b.vz *= -0.3
      }
      if (b.y > level || b.vy > 0) return b.age < 2
      this.poke(b.x, b.z, -12, 1)
      return false
    })
    this.bubbles = this.bubbles.filter((b) => {
      const stream = this.fluid.flow(this.column(b.x, b.y), b.y)
      b.age += dt
      b.vx += (stream.x * 0.7 - b.vx) * 0.12
      b.vy += (stream.y * 0.7 + 26 + b.size * 9 - b.vy) * 0.12
      b.x += b.vx * dt
      b.y = Math.max(2, b.y + b.vy * dt)
      const room = this.half(b.y) - 3
      b.x = Math.max(-room, Math.min(room, b.x))
      if (b.y < level - 1) return b.age < 6
      this.foam(b.x, (hash(this.count, 31) - 0.5) * 40)
      return false
    })
    const room = this.half(level) - 3
    this.froth = this.froth.filter((f) => {
      f.life -= dt
      if (this.landing) {
        const [dx, dz] = [f.x - this.landing.x, f.z + 4]
        const d = Math.hypot(dx, dz) || 1
        f.x += (dx / d) * dt * Math.max(0, 70 - d * 2)
        f.z += (dz / d) * dt * Math.max(0, 70 - d * 2)
      }
      // Bubbles climb the bent edge of the drink and gather there.
      const out = Math.hypot(f.x, f.z) || 1
      const pull = (6 + out * 0.2) * dt
      f.x += (f.x / out) * pull
      f.z += (f.z / out) * pull
      const far = Math.hypot(f.x, f.z)
      const most = room - (f.size > 2 ? 1 : 0)
      if (far > most) {
        f.x *= most / far
        f.z *= most / far
      }
      return f.life > 0
    })
    for (let i = 0; i < this.froth.length; i++)
      for (let j = i + 1; j < this.froth.length; j++) {
        const [a, b] = [this.froth[i]!, this.froth[j]!]
        const [dx, dz] = [b.x - a.x, b.z - a.z]
        const gap = Math.abs(dx) + Math.abs(dz)
        if (gap > 0.1 && gap < (a.size + b.size) * 0.9) {
          a.x -= dx * 0.06
          a.z -= dz * 0.06
          b.x += dx * 0.06
          b.z += dz * 0.06
        }
      }
  }

  /** A cold glass on a warm day. */
  protected chill() {
    if (this.level < this.brim * 0.35 || this.cubes.length === 0) return
    if (this.count % 9 === 0 && this.sweat.length < 46) {
      const k = this.count
      this.sweat.push({ a: (hash(k, 41) - 0.5) * 2.5, y: 4 + hash(k, 42) * (this.level + 2), size: 1, slide: 0 })
    }
    for (const s of this.sweat) {
      if (s.size < 2.6) s.size += hash(Math.round(s.a * 99), 43) * 0.012
      else if (hash(Math.round(s.a * 99), 44) > 0.72) s.slide = Math.min(30, s.slide + 0.4)
      s.y -= s.slide / 60
    }
    this.sweat = this.sweat.filter((s) => s.y > 1)
  }

  paint(out: Pixels) {
    out.clear()
    const { shape, level, half } = { shape: this.shape, level: this.level, half: (y: number) => this.half(y) }
    const cx = this.foot.x
    const floor = this.foot.y - BASE
    const rim = this.shape.height - BASE - 1
    const { w, milk } = this.fluid
    const milkAt = (u: number, y: number) => milk[Math.max(0, Math.min(this.fluid.rows - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(((u + 1) / 2) * (w - 1))))] ?? 0
    const tones = new Float32Array(out.width * out.height).fill(-1)
    const outer = (y: number) => half(y) + 2
    const arc = (x: number, r: number) => Math.sqrt(Math.max(0, r * r - x * x))

    // Clear glass, with whatever stands behind it showing through.
    const wide = Math.floor(outer(rim))
    for (let x = -wide; x <= wide; x++) {
      const back = floor - rim - arc(x, outer(rim)) * LEAN
      const front = this.foot.y + arc(x, outer(-BASE)) * LEAN
      for (let sy = Math.round(back); sy <= front; sy++) {
        const y = floor - sy + arc(x, outer(rim)) * LEAN
        if (Math.abs(x) <= outer(Math.max(-BASE, Math.min(rim, y)))) out.set(cx + x, sy, [226, 242, 246], y < rim - 2 ? 66 : 44)
      }
    }
    // The heavy foot of the glass catches light like a lens.
    for (let x = -Math.floor(outer(0)); x <= outer(0); x++)
      for (let y = -BASE; y <= 0; y++) {
        if (Math.abs(x) > outer(y)) continue
        const u = x / outer(y)
        const glow: RGB = level > 4 ? (Math.abs(u - 0.35) < 0.3 ? TEA[4]! : TEA[2]!) : [196, 220, 226]
        out.set(cx + x, floor - y + arc(x, outer(y)) * LEAN, y === -2 && u < 0.5 ? white[3]! : blend(glow, ICE[1]!, y > -2 ? 0.15 : 0.5), level > 4 ? 240 : 150)
      }

    // The drink through the front of the glass.
    const deep = Math.max(1, level)
    const r = half(level)
    if (level > 0.5) {
      for (let x = -Math.floor(r); x <= r; x++) {
        const lip = level + this.bob(x / r, arc(x, r) / r)
        for (let y = -1; y <= lip; y++) {
          const h = half(y)
          if (Math.abs(x) > h) continue
          const u = x / h
          const m = milkAt(u, Math.min(y, level - 1))
          const thick = Math.min(1, m * 3.4)
          // Clear tea glows where the sun leaves it, at the far side. Milky tea is lit where the sun falls.
          const clear = 1.25 * hill(u - 0.42, 0.42) * (1.1 - (0.7 * y) / deep) - 2.7 * Math.max(0, Math.abs(u) - 0.72)
          const solid = 0.55 * hill(u + 0.45, 0.45) - 1.5 * Math.max(0, u - 0.45)
          const tone = toneOf(m) + clear * (1 - thick) + solid * thick - (y < 2 ? 0.7 : 0)
          const sy = Math.round(floor - y + arc(x, h) * LEAN)
          tones[sy * out.width + cx + x] = tone
          out.set(cx + x, sy, ink(tone))
        }
      }
      // Its surface from above, with every ripple catching light on one side.
      for (let x = -Math.floor(r); x <= r; x++) {
        const reach = arc(x, r)
        const top = floor - level - this.bob(x / r, -reach / r) - reach * LEAN
        const bottom = floor - level - this.bob(x / r, reach / r) + reach * LEAN
        for (let sy = Math.round(top); sy <= Math.round(bottom); sy++) {
          const z = bottom > top ? (((sy - top) / (bottom - top)) * 2 - 1) * reach : 0
          const [u, v] = [x / r, z / r]
          const slope = (this.bob(u - 0.05, v - 0.06) - this.bob(u + 0.05, v + 0.06)) * 1.1
          const m = milkAt(u * 0.96, level - 2)
          const edge = u * u + v * v > 0.93 ? (v > 0.1 ? 1 : -0.7) : 0
          const shine = Math.abs(u * 0.5 + v + 0.55) < 0.09 && u < 0.35 ? 0.9 : 0
          const tone = toneOf(m) + 0.75 - Math.max(-1.6, Math.min(2.2, slope)) * -1 + edge + shine
          tones[sy * out.width + cx + x] = tone
          out.set(cx + x, sy, ink(tone))
        }
      }
    }

    for (const b of this.bubbles) this.dotIn(out, tones, cx + b.x, floor - b.y + b.z * LEAN, b.size, 1.7)
    for (const f of this.froth) this.bubble(out, cx + f.x, floor - level - this.bob(f.x / r, f.z / r) + f.z * LEAN, f)

    // Ice from the back to the front, with the stream falling between.
    const order = [...this.cubes].sort((a, b) => a.z - b.z)
    let poured = false
    const strawZ = this.straw?.z ?? 99
    let drunk = !this.straw
    for (const c of order) {
      if (!poured && c.z > -4) poured = this.paintStream(out, cx, floor)
      if (!drunk && c.z > strawZ) drunk = this.paintStraw(out, tones, cx, floor)
      this.paintCube(out, tones, c, cx, floor)
    }
    if (!poured) this.paintStream(out, cx, floor)
    if (!drunk) this.paintStraw(out, tones, cx, floor)
    for (const b of this.beads) {
      const [x, y] = [cx + b.x, floor - b.y + b.z * LEAN]
      for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) out.set(x + i, y + j, ink((b.milk ? 7 : 3.2) - j))
    }
    this.paintGlass(out, cx, floor, rim, outer, arc, shape)
  }

  protected dotIn(out: Pixels, tones: Float32Array, x: number, y: number, size: number, up: number) {
    ;[x, y] = [Math.round(x), Math.round(y)]
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const tone = tones[(y + j) * out.width + x + i] ?? -1
        if (tone >= 0) out.set(x + i, y + j, ink(tone + up - (i + j) * 0.5))
      }
  }

  protected bubble(out: Pixels, x: number, y: number, f: { size: number; cream: boolean }) {
    ;[x, y] = [Math.round(x), Math.round(y)]
    const base = f.cream ? 5.6 : 4
    if (f.size < 1.7) return out.set(x, y, ink(base + 1))
    const [w, h] = f.size < 2.4 ? [3, 2] : [4, 3]
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (h > 2 && (i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue
        const edge = j === h - 1 || i === w - 1
        out.set(x + i - 1, y + j - 1, ink(base + (i + j < 2 ? 2 : edge ? 1 : 0)))
      }
  }

  protected paintCube(out: Pixels, tones: Float32Array, c: Cube, cx: number, floor: number) {
    const view = cubeView(this.cube, c.yaw, c.pitch, c.roll)
    const mid = (view.size - 1) / 2
    const [px, py] = [Math.round(cx + c.x) - mid, Math.round(floor - c.y + c.z * LEAN) - mid]
    const steep = Math.hypot(1, LEAN)
    for (let j = 0; j < view.size; j++)
      for (let i = 0; i < view.size; i++) {
        const lit = view.lit[j * view.size + i]!
        if (lit > 5) continue
        const [sx, sy] = [px + i, py + j]
        const up = c.y + view.up[j * view.size + i]!
        const near = c.z + view.near[j * view.size + i]!
        const x = sx - cx
        const surface = this.level + (this.level > 1 ? this.bob(x / this.half(this.level), near / this.half(this.level)) : 0)
        if (up >= surface) {
          // A thin wet line where the ice leaves the drink.
          const line = this.level > 1 && up - surface < 1.3
          out.set(sx, sy, line ? ink((tones[sy * out.width + sx] ?? 3) + 1.4) : ICE[Math.max(0, Math.min(4, Math.round(lit + 1.4)))]!)
          continue
        }
        const tone = tones[sy * out.width + sx] ?? -1
        if (tone < 0) continue
        const wallAt = Math.sqrt(Math.max(0, this.half(up) ** 2 - x * x))
        const depth = Math.min(Math.max(0, wallAt - near) * steep, ((surface - up) * steep) / LEAN)
        const m = this.fluid.rows ? this.fluid.milk[Math.max(0, Math.min(this.fluid.rows - 1, Math.round(up))) * this.fluid.w + Math.max(0, Math.min(this.fluid.w - 1, Math.round(this.column(x, up))))]! : 0
        const seen = Math.exp(-depth * (0.022 + m * 0.55))
        if (seen > 0.12) out.set(sx, sy, ink(tone + (0.35 + lit * 0.95) * seen))
      }
  }

  protected paintStream(out: Pixels, cx: number, floor: number) {
    const { links } = this
    const z = -4 * LEAN
    for (let k = 0; k < links.length; k++) {
      const a = links[k]!
      const b = links[k + 1]
      const width = (l: Link) => Math.max(2, l.width * Math.pow(46 / Math.max(46, -l.vy), 0.3))
      // Pieces hold together while they are close. Further apart, they are drops.
      const joined = b && !b.first && b.y - a.y < 26
      const [y0, y1] = joined ? [a.y, b.y] : [a.y, a.y + 3]
      for (let y = Math.max(y0, this.floorAt(a.x)); y <= y1; y++) {
        const t = joined ? (y - a.y) / Math.max(0.01, b.y - a.y) : 0
        const x = joined ? a.x + (b.x - a.x) * t : a.x
        const wobble = Math.sin(y * 0.24 + this.clock * 31) * 0.6
        const w = Math.max(1, Math.round((joined ? width(a) + (width(b) - width(a)) * t : 2) + wobble))
        const left = Math.round(cx + x - w / 2)
        const sy = Math.round(floor - y + z)
        for (let i = 0; i < w; i++) {
          const across = w < 2 ? 0.4 : i / (w - 1)
          const glint = across > 0.1 && across < 0.4 && noise(y * 0.07 + this.clock * 13, 2, 8) > 0.42
          out.set(left + i, sy, a.milk ? ink(across > 0.8 ? 5.4 : across < 0.1 ? 6.2 : 7) : ink(across > 0.8 ? 1.4 : glint ? 4 : across < 0.45 ? 3 : 2.2))
        }
      }
    }
    return true
  }

  protected paintStraw(out: Pixels, tones: Float32Array, cx: number, floor: number) {
    const s = this.straw!
    const long = this.shape.height + 34
    const lift = (1 - s.down) * 130
    for (let k = 0; k < long; k++) {
      const y = k + lift + 2
      const lean = k * 0.13
      const under = y < this.level
      const x = cx + s.x + lean + (under ? -2 : 0)
      const sy = Math.round(floor - y + s.z * LEAN)
      for (let i = 0; i < 8; i++) {
        const sx = Math.round(x) + i
        const stripe = ((k + i * 0.8) / 9) % 2 < 1
        const step = i === 0 ? 1 : i > 5 ? -1 : 0
        if (!under) {
          out.set(sx, sy, k > long - 3 ? (i > 0 && i < 7 ? shade('red', 0) : shade('red', 3)) : stripe ? shade('red', 2 + step) : shade('white', 2 + step))
          continue
        }
        const tone = tones[sy * out.width + sx] ?? -1
        if (tone < 0) continue
        const near = Math.exp(-(this.level - y) * 0.035)
        if (near > 0.16) out.set(sx, sy, ink(tone + (stripe ? -1.3 : 0.9) * near))
      }
    }
    return true
  }

  protected paintGlass(out: Pixels, cx: number, floor: number, rim: number, outer: (y: number) => number, arc: (x: number, r: number) => number, shape: Glass) {
    const on = (x: number, y: number, color: RGB, share = 1) => {
      const [sx, sy] = [cx + x, Math.round(floor - y + arc(x, outer(y)) * LEAN)]
      const at = (sy * out.width + sx) * 4
      // Light on the glass lies over what is behind it.
      const under: RGB = [out.data[at]!, out.data[at + 1]!, out.data[at + 2]!]
      out.set(sx, sy, share < 1 ? blend(under, color, share) : color, Math.max(out.data[at + 3]!, share * 255))
    }
    // Both sides, dark outside and bright inside, so the glass has a thickness.
    for (let y = -BASE; y < rim; y++) {
      const e = Math.round(outer(y))
      out.set(cx - e, floor - y, shade('stone', 3))
      out.set(cx - e + 1, floor - y, white[3]!)
      out.set(cx + e, floor - y, shade('stone', 2))
      out.set(cx + e - 1, floor - y, y % 23 < 15 ? white[2]! : shade('stone', 4))
    }
    const ring = (y: number, front: boolean, color: RGB, r = outer(y)) => {
      let last: number | null = null
      for (let x = -Math.floor(r); x <= r; x++) {
        const sy = Math.round(floor - y + (front ? 1 : -1) * arc(x, r) * LEAN)
        const [a, b] = last === null ? [sy, sy] : [Math.min(sy, last + Math.sign(sy - last)), Math.max(sy, last + Math.sign(sy - last))]
        for (let k = a; k <= b; k++) out.set(cx + x, k, color)
        last = sy
      }
    }
    ring(-BASE, true, shade('stone', 2))
    // One long window of light on the left, one thin echo on the right.
    for (let y = 6; y < rim - 7; y++) {
      const gap = y > rim * 0.62 && y < rim * 0.67
      const x = Math.round(-outer(y) * 0.8)
      if (!gap) for (let i = 0; i < (y > rim * 0.67 ? 3 : 4); i++) if (y > 9 + i && y < rim - 8 - i) on(x + i, y, white[3]!, 0.86)
      if (y > rim * 0.3 && y < rim * 0.86) on(Math.round(outer(y) * 0.83), y, white[3]!, 0.6)
    }
    for (const s of this.sweat) {
      const r = outer(s.y)
      const x = Math.round(Math.sin(s.a) * r * 0.97)
      const size = Math.floor(s.size)
      if (s.slide > 1) for (let k = 2; k < 9; k++) if (s.y + k < shape.height * 0.8 && k % 2) on(x, s.y + k, white[3]!, 0.35)
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) on(x + i, s.y - j, i + j === 0 ? white[3]! : blend(ICE[1]!, white[3]!, 0.4), 0.9)
    }
    ring(rim, false, white[3]!)
    ring(rim - 1, false, shade('stone', 4))
    ring(rim, true, white[3]!)
    ring(rim - 1, true, white[3]!)
    ring(rim - 2, true, shade('stone', 3))
  }
}
