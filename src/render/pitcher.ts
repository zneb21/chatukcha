import Phaser from 'phaser'
import { shade, type Ramp } from './palette'
import { hash, noise, Pixels } from './pixels'
import { upload } from './texture'
import tools from './tools.json'

/** What clear glass looks like with nothing in it. */
const TINT = [232, 244, 248] as const
/** Inside of each see-through container: first and last row, left and right edges at both ends, and how round it looks from above. */
const INSIDE = {
  pitcher: { w: tools.pitcher.w, h: tools.pitcher.h, foot: tools.pitcher.foot, y0: tools.pitcher.foot[1]! - 55, y1: tools.pitcher.foot[1]! - 1, left: [tools.pitcher.foot[0]! - 24, tools.pitcher.foot[0]! - 20], right: [tools.pitcher.foot[0]! + 24, tools.pitcher.foot[0]! + 20], rise: 0.48 },
  blender: { w: tools.blender.w, h: tools.blender.h, foot: tools.blender.foot, y0: tools.blender.foot[1]! - 91, y1: tools.blender.foot[1]! - 33, left: [tools.blender.foot[0]! - 24, tools.blender.foot[0]! - 17], right: [tools.blender.foot[0]! + 24, tools.blender.foot[0]! + 17], rise: 0.48 },
} as const

let count = 0

/** A clear pitcher or blender with liquid in it. The origin is the middle of the base, where it stands. */
export class Glass extends Phaser.GameObjects.Container {
  private key = `glass-${++count}`
  private picture: Pixels
  readonly glass: Phaser.GameObjects.Image
  private shown = ''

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

  /** `level` is 0 to 1. `slosh` tips the surface, and `froth` adds a pale head. */
  fill(level: number, ramp: Ramp = 'cha', tone = 2, slosh = 0, froth = 0) {
    const now = `${level.toFixed(2)}${ramp}${tone.toFixed(1)}${slosh.toFixed(1)}${froth.toFixed(1)}`
    if (now === this.shown) return
    this.shown = now
    const { y0, y1, left, right, rise } = INSIDE[this.kind]
    const p = this.picture
    p.clear()
    const top = level > 0 ? Math.round(y1 - level * (y1 - y0)) : y1 + 9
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
        const surface = top + slosh * (u - 0.5) * 2
        const at = y + dip(u, l, r)
        // Empty glass still catches the light, so it never disappears against the bench.
        if (y < surface) {
          p.set(x, at, TINT, 84)
          continue
        }
        const light = u < 0.08 ? -0.3 : u < 0.32 ? 0.7 : u > 0.82 ? -1 : u > 0.62 ? -0.5 : 0
        const cloud = (noise(x * 0.14, y * 0.1, 3) - 0.5) * 0.9
        p.set(x, at, froth > 0 && y < surface + Math.min(2 + froth * 6, (y1 - top) * 0.3) ? shade(ramp, tone + 1.4 + light + cloud) : shade(ramp, tone + light + cloud))
      }
    }
    if (rise && level > 0)
      disc(top, (x, y, u, v) => {
        const edge = u * u + v * v > 0.86 ? (v < 0 ? -0.6 : 0.9) : 0
        p.set(x, y, froth > 0 ? shade(ramp, tone + (hash(x >> 1, y >> 1, 4) > 0.75 ? 2.6 : 1.7)) : shade(ramp, tone + 0.7 + edge))
      })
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
