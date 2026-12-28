import Phaser from 'phaser'
import { shade, type Ramp } from './palette'
import { noise, Pixels } from './pixels'
import { upload } from './texture'

/** Inside of each see-through container: first and last row, then left and right edges at both ends. */
const INSIDE = {
  pitcher: { w: 70, h: 64, y0: 10, y1: 57, left: [17, 19], right: [48, 46] },
  blender: { w: 76, h: 124, y0: 19, y1: 87, left: [13, 18], right: [57, 52] },
} as const

let count = 0

/** A clear pitcher or blender with liquid in it. The origin is the middle of the base. */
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
    const { w, h } = INSIDE[kind]
    this.picture = new Pixels(w, h)
    upload(scene, this.key, this.picture)
    this.glass = scene.add.image(0, 0, 'props', kind).setOrigin(0.5, 1)
    this.add([scene.add.image(0, 0, this.key).setOrigin(0.5, 1), this.glass])
    scene.add.existing(this)
  }

  /** `level` is 0 to 1. `slosh` tips the surface, and `froth` adds a pale head. */
  fill(level: number, ramp: Ramp = 'cha', tone = 2, slosh = 0, froth = 0) {
    const now = `${level.toFixed(2)}${ramp}${tone.toFixed(1)}${slosh.toFixed(1)}${froth.toFixed(1)}`
    if (now === this.shown) return
    this.shown = now
    const { y0, y1, left, right } = INSIDE[this.kind]
    const p = this.picture
    p.clear()
    const top = y1 - level * (y1 - y0)
    if (level > 0)
      for (let y = Math.floor(top - 3); y <= y1; y++) {
        const t = Math.max(0, (y - y0) / (y1 - y0))
        const l = Math.round(left[0] + (left[1] - left[0]) * t) + (y > y1 - 2 ? 1 : 0)
        const r = Math.round(right[0] + (right[1] - right[0]) * t) - (y > y1 - 2 ? 1 : 0)
        for (let x = l; x <= r; x++) {
          const u = (x - l) / (r - l)
          const surface = top + slosh * (u - 0.5) * 2
          if (y < surface) continue
          const light = u < 0.12 ? 0.7 : u > 0.86 ? -0.9 : 0
          const cloud = (noise(x * 0.14, y * 0.1, 3) - 0.5) * 0.9
          p.set(x, y, froth > 0 && y < surface + 2 + froth * 6 ? shade('wall', 4.4 + light + cloud) : shade(ramp, tone + light + cloud + (y < surface + 1 ? 0.9 : 0)))
        }
      }
    upload(this.scene, this.key, p)
  }

  destroy(fromScene?: boolean) {
    this.scene?.textures.remove(this.key)
    super.destroy(fromScene)
  }
}
