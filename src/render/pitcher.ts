import Phaser from 'phaser'
import { Drink } from './drink'
import { LEAN } from './ice'
import { shade, type Ramp, type RGB } from './palette'
import { hash, noise, Pixels } from './pixels'
import { pace, upload } from './texture'
import tools from './tools.json'

/** What clear glass looks like with nothing in it. */
const TINT = [232, 244, 248] as const
/** Inside of each see-through container: first and last row, left and right edges at both ends, and how round it looks from above. */
const INSIDE = {
  pitcher: { w: tools.pitcher.w, h: tools.pitcher.h, foot: tools.pitcher.foot, y0: tools.pitcher.foot[1]! - 55, y1: tools.pitcher.foot[1]! - 1, left: [tools.pitcher.foot[0]! - 24, tools.pitcher.foot[0]! - 20], right: [tools.pitcher.foot[0]! + 24, tools.pitcher.foot[0]! + 20], rise: 0.48 },
  blender: { w: tools.blender.w, h: tools.blender.h, foot: tools.blender.foot, y0: tools.blender.foot[1]! - 91, y1: tools.blender.foot[1]! - 33, left: [tools.blender.foot[0]! - 24, tools.blender.foot[0]! - 17], right: [tools.blender.foot[0]! + 24, tools.blender.foot[0]! + 17], rise: 0.48 },
} as const

const between = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! * (1 - t) + b[i]! * t)) as unknown as RGB
type Tone = { ramp: Ramp; tone: number }

/** The drink in a jug: waves where a stream lands, and clouds of milk or syrup that slowly become one with the tea. */
class Stirred extends Drink {
  private from: Tone | null = null
  private to: Tone | null = null
  private turn = 1
  private cloud: Tone = { ramp: 'white', tone: 3 }

  constructor(readonly tall: number) {
    super({ top: 50, bottom: tall > 56 ? 36 : 42, height: tall + 1 }, 0, 8, 0, 1)
  }

  protected override get mixing() {
    return this.fluid.amount() > 0.05 || this.landing !== null
  }

  set(rows: number, to: Tone) {
    this.level = rows
    this.fluid.fill(rows)
    if (this.to && this.to.ramp !== to.ramp && rows > 3 && this.from) {
      this.from = this.to
      this.turn = 0
    } else if (!this.from || this.turn >= 1) this.from = to
    this.to = to
  }

  add(tone: Tone, rows: number, x: number) {
    this.cloud = tone
    if (this.level > 8) this.fluid.add(this.column(x, this.level), this.level - 5, 3, rows)
  }

  /** A stream lands for a moment, `force` 0 to 1. */
  rain(x: number, force: number) {
    this.land({ x, y: this.level, vx: 0, vy: -420 * force, width: 7, milk: false, first: false })
  }

  protected override mingle(dt: number) {
    const { fluid } = this
    fluid.weight = 130
    fluid.blend = 1.2
    fluid.thin(1 - 0.75 * dt)
    // The new colour spreads while the cloud melts away.
    this.turn = Math.min(1, this.turn + dt * 0.9)
  }

  protected override chill() {}

  /** `u` from -1 to 1, `y` up from the floor. */
  colour(u: number, y: number, light: number): RGB {
    const [from, to] = [this.from!, this.to!]
    const step = Math.round(this.turn * 4) / 4
    const own = step >= 1 ? shade(to.ramp, to.tone + light) : between(shade(from.ramp, from.tone + light), shade(to.ramp, to.tone + light), step)
    const { fluid } = this
    const thick = fluid.milk[Math.max(0, Math.min(fluid.rows - 1, Math.round(y))) * fluid.w + Math.max(0, Math.min(fluid.w - 1, Math.round(((u + 1) / 2) * (fluid.w - 1))))]!
    return thick > 0.34 ? shade(this.cloud.ramp, this.cloud.tone + light * 0.5) : thick > 0.14 ? between(own, shade(this.cloud.ramp, this.cloud.tone + light * 0.5), 0.5) : own
  }

  lift(u: number, v: number) {
    return this.bob(u, v) * 0.55
  }

  specks(paint: (x: number, y: number, up: number) => void) {
    for (const b of this.beads) paint(b.x, b.y - b.z * LEAN, 1.4)
    for (const b of this.bubbles) if (b.size > 1) paint(b.x, b.y - Math.min(8, b.z), 1.6)
    for (const f of this.froth) paint(f.x, this.level + this.lift(f.x / 22, f.z / 22) - f.z * LEAN, 2.4)
  }
}

let count = 0

/** A clear pitcher or blender with liquid in it. The origin is the middle of the base, where it stands. */
export class Glass extends Phaser.GameObjects.Container {
  private key = `glass-${++count}`
  private picture: Pixels
  readonly glass: Phaser.GameObjects.Image
  private shown = ''
  private stirred: Stirred | null = null
  private due = 0
  private latest: Parameters<Glass['fill']> = [0]

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly kind: keyof typeof INSIDE,
  ) {
    super(scene, x, y)
    const { w, h, foot } = INSIDE[kind]
    this.picture = new Pixels(w, h)
    upload(scene, this.key, this.picture)
    this.glass = scene.add.image(0, 0, 'props', kind).setOrigin(foot[0]! / w, foot[1]! / h)
    this.add([scene.add.image(0, 0, this.key).setOrigin(foot[0]! / w, foot[1]! / h), this.glass])
    scene.add.existing(this)
    this.fill(0)
  }

  /** From now on the drink inside moves, as long as `tick` is called. */
  wake() {
    const { y0, y1 } = INSIDE[this.kind]
    this.stirred ??= new Stirred(y1 - y0)
    return this
  }

  tick(seconds: number, landing = 0, x = landing > 0 ? 1 : 0) {
    const { stirred } = this
    if (!stirred) return
    if (landing) stirred.rain(x, Math.abs(landing))
    stirred.step(seconds, null)
    if ((this.due -= seconds) > 0) return
    this.due = Math.max(-0.03, this.due) + pace(0.032, seconds)
    this.shown = ''
    this.fill(...this.latest)
  }

  /** Milk or syrup goes in, `rows` pixels of it. */
  cloud(ramp: Ramp, tone: number, rows: number, x = 4) {
    this.stirred?.add({ ramp, tone }, rows, x)
  }

  shake(force: number) {
    this.stirred?.bump(force)
  }

  /** `level` is 0 to 1. `slosh` tips the surface, and `froth` adds a pale head. */
  fill(level: number, ramp: Ramp = 'cha', tone = 2, slosh = 0, froth = 0) {
    const now = `${level.toFixed(2)}${ramp}${tone.toFixed(1)}${slosh.toFixed(1)}${froth.toFixed(1)}`
    if (now === this.shown) return
    this.shown = now
    this.latest = [level, ramp, tone, slosh, froth]
    const live = this.stirred
    const { y0, y1, left, right, rise } = INSIDE[this.kind]
    const p = this.picture
    p.clear()
    const top = level > 0 ? Math.round(y1 - level * (y1 - y0)) : y1 + 9
    live?.set(Math.max(0, y1 - top), { ramp, tone })
    const edges = (y: number) => {
      const t = Phaser.Math.Clamp((y - y0) / (y1 - y0), 0, 1)
      return [Math.round(left[0]! + (left[1]! - left[0]!) * t), Math.round(right[0]! + (right[1]! - right[0]!) * t)] as const
    }
    /** How far the front of a round body hangs below its axis. */
    const dip = (u: number, l: number, r: number) => Math.round(((r - l) / 2) * rise * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)))
    const disc = (y: number, paint: (x: number, y: number, u: number, v: number) => void) => {
      const [l, r] = edges(y)
      const tall = ((r - l) / 2) * rise
      for (let j = -Math.floor(tall); j <= tall; j++)
        for (let x = l; x <= r; x++) {
          const [u, v] = [((x - l) / (r - l)) * 2 - 1, j / tall]
          if (u * u + v * v <= 1) paint(x, y + j, u, v)
        }
    }
    if (rise) disc(y0, (x, y) => p.set(x, y, TINT, 84))
    for (let y = y0; y <= y1; y++) {
      const [l, r] = edges(y)
      for (let x = l; x <= r; x++) {
        const u = (x - l) / (r - l)
        const surface = top + slosh * (u - 0.5) * 2 - (live && level > 0 ? live.lift(u * 2 - 1, Math.sqrt(1 - (u * 2 - 1) ** 2)) : 0)
        const at = y + dip(u, l, r)
        // Empty glass still catches the light, so it never disappears against the bench.
        if (y < surface) {
          p.set(x, at, TINT, 84)
          continue
        }
        const light = u < 0.08 ? -0.3 : u < 0.32 ? 0.7 : u > 0.82 ? -1 : u > 0.62 ? -0.5 : 0
        const cloud = (noise(x * 0.14, y * 0.1, 3) - 0.5) * 0.9
        if (live && !(froth > 0 && y < surface + 2 + froth * 6)) p.set(x, at, live.colour(u * 2 - 1, y1 - y, light + cloud))
        else p.set(x, at, froth > 0 && y < surface + Math.min(2 + froth * 6, (y1 - top) * 0.3) ? shade(ramp, tone + 1.4 + light + cloud) : shade(ramp, tone + light + cloud))
      }
    }
    if (rise && level > 0)
      disc(top, (x, y, u, v) => {
        const edge = u * u + v * v > 0.86 ? (v < 0 ? -0.6 : 0.9) : 0
        const bob = live ? live.lift(u, v) : 0
        const slope = live ? Math.max(-1.3, Math.min(1.8, (live.lift(u - 0.08, v - 0.1) - live.lift(u + 0.08, v + 0.1)) * 1.4)) : 0
        if (live && !froth) p.set(x, y - bob, live.colour(u * 0.94, y1 - top - 2, 0.7 + edge + slope))
        else p.set(x, y, froth > 0 ? shade(ramp, tone + slope + (hash(x >> 1, y >> 1, 4) > 0.75 ? 2.6 : 1.7)) : shade(ramp, tone + 0.7 + edge))
      })
    if (live && level > 0) live.specks((x, y, up) => p.set((left[0]! + right[0]!) / 2 + x, y1 - y, shade(ramp, tone + up)))
    upload(this.scene, this.key, p)
  }

  /** The height of a fill level above the base, for lines and streams. */
  fillHeight(level: number) {
    const { y0, y1 } = INSIDE[this.kind]
    return Math.round(level * (y1 - y0)) + 1
  }

  destroy(fromScene?: boolean) {
    this.scene?.textures.remove(this.key)
    super.destroy(fromScene)
  }
}
