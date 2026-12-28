import Phaser from 'phaser'
import { shade, tint } from '../render/palette'
import { Pixels } from '../render/pixels'
import { upload } from '../render/texture'

/** A bar of colours that runs from 0 to `max`, with a gold bracket round the perfect stretch. The kettle and the blender share it. */
export class Dial extends Phaser.GameObjects.Container {
  private pointer: Phaser.GameObjects.Graphics

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private wide: number,
    private max: number,
    private best: { from: number; to: number },
    name: string,
    colour: (value: number) => ReturnType<typeof shade>,
  ) {
    super(scene, x, y)
    const p = new Pixels(wide, 20)
    for (let py = 3; py < 17; py++)
      for (let px = 1; px < wide - 1; px++) {
        const light = py < 6 ? 22 : py > 13 ? -22 : 0
        const [r, g, b] = colour(((px - 4) / (wide - 8)) * max)
        const lit = (v: number) => Math.max(0, Math.min(255, v + light))
        p.set(px, py, py === 3 || py === 16 || px === 1 || px === wide - 2 ? shade('ink', 0) : [lit(r), lit(g), lit(b)])
      }
    const [a, b] = [this.at(best.from), this.at(best.to)]
    for (const py of [0, 1, 18, 19]) p.row(a - 2, b + 2, py, shade('mango', py % 2 ? 3 : 4))
    for (let py = 0; py < 20; py++) for (const px of [a - 2, a - 1, b + 1, b + 2]) p.set(px, py, shade('mango', 4))
    this.pointer = scene.add.graphics()
    this.add([scene.add.image(0, 0, upload(scene, name, p)).setOrigin(0), this.pointer])
  }

  private at(value: number) {
    return Math.round((Phaser.Math.Clamp(value / this.max, 0, 1)) * (this.wide - 8)) + 4
  }

  /** A fat arrow that bobs along the bar. Between the gold marks it turns gold and the frame blinks. */
  show(value: number, clock: number) {
    const now = value >= this.best.from && value <= this.best.to
    const x = this.at(value)
    const y = -7 - Math.round(Math.abs(Math.sin(clock * (now ? 11 : 5))) * 3)
    const g = this.pointer.clear()
    if (now && Math.floor(clock * 7) % 2) {
      const [a, b] = [this.at(this.best.from), this.at(this.best.to)]
      g.lineStyle(1, tint('white', 3)).strokeRect(a - 2.5, -0.5, b - a + 6, 21)
    }
    // Rows of whole pixels, so the arrow is as crisp as everything else.
    for (let i = 0; i < 9; i++) g.fillStyle(tint('ink', 0)).fillRect(x - 8 + i, y + i, 17 - i * 2, 2)
    for (let i = 0; i < 7; i++) g.fillStyle(now ? tint('mango', i < 2 ? 4 : 3) : tint('white', i < 2 ? 3 : 2)).fillRect(x - 6 + i, y + 1 + i, 13 - i * 2, 1)
  }
}
