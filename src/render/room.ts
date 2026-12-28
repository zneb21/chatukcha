import Phaser from 'phaser'
import { DECOR_ORDER } from '../content/decor'
import { tint } from './palette'
import { Street } from './street'

export type Time = 'morning' | 'noon' | 'evening' | 'rain'
const FRONT = new Set(['till', 'cups'])

/** The shop seen from behind the counter. People stand between the furniture and the counter. */
export class Room extends Phaser.GameObjects.Container {
  readonly people: Phaser.GameObjects.Container
  /** Drawn behind the people: bursts and impact colours. */
  readonly glow: Phaser.GameObjects.Container
  private back: Phaser.GameObjects.Container
  private front: Phaser.GameObjects.Container
  private air: Phaser.GameObjects.Graphics
  private street!: Street
  private crowns: { image: Phaser.GameObjects.Image; phase: number }[] = []
  private motes = Array.from({ length: 16 }, (_, i) => ({ x: 120 + ((i * 97) % 420), y: 110 + ((i * 53) % 210), s: 0.4 + ((i * 7) % 5) / 6 }))
  private clock = 0

  constructor(
    scene: Phaser.Scene,
    public time: Time,
    private placed: Record<string, string>,
  ) {
    super(scene, 0, 0)
    this.back = this.layer(false)
    this.glow = scene.add.container()
    this.people = scene.add.container()
    this.front = this.layer(true)
    this.air = scene.add.graphics()
    this.add([this.back, this.glow, this.people, this.front, this.air])
    scene.add.existing(this)
  }

  private layer(front: boolean) {
    const { scene } = this
    const atlas = `decor-${this.time}`
    const box = scene.add.container()
    if (!front) {
      this.crowns = []
      box.add(scene.add.image(0, 0, `room-${this.time}`).setOrigin(0))
      this.street = new Street(scene, this.time)
      box.add(this.street)
    } else box.add(scene.add.image(0, 0, atlas, 'counter').setOrigin(0))
    for (const slot of DECOR_ORDER) {
      const style = this.placed[slot]
      if (!style || FRONT.has(slot) !== front) continue
      for (const name of [`${slot}-${style}-shadow`, `${slot}-${style}`]) {
        if (!scene.textures.get(atlas).has(name)) continue
        const image = scene.add.image(0, 0, atlas, name).setOrigin(0).setName(slot)
        box.add(image)
        if (slot === 'tree' && !name.endsWith('shadow')) {
          // The crown moves by one pixel in the breeze while the trunk stays put.
          const frame = image.frame
          const cut = Math.round(frame.cutHeight * 0.62)
          image.setCrop(frame.x, frame.y + cut, frame.cutWidth, frame.cutHeight - cut)
          const crown = scene.add.image(0, 0, atlas, name).setOrigin(0).setName(slot)
          crown.setCrop(frame.x, frame.y, frame.cutWidth, cut + 1)
          box.add(crown)
          this.crowns.push({ image: crown, phase: 0 })
        }
      }
    }
    return box
  }

  /** Crossfades to another time of day, or to newly placed furniture. */
  show(time: Time, placed = this.placed, duration = 900) {
    if (time === this.time && placed === this.placed) return
    this.time = time
    this.placed = placed
    const old = [this.back, this.front]
    this.back = this.layer(false)
    this.front = this.layer(true)
    this.addAt(this.back, 1)
    this.addAt(this.front, this.getIndex(old[1]!) + 1)
    if (duration <= 0) {
      old.forEach((o) => o.destroy())
      return
    }
    for (const layer of [this.back, this.front]) layer.setAlpha(0)
    this.scene.tweens.add({ targets: [this.back, this.front], alpha: 1, duration, onComplete: () => old.forEach((o) => o.destroy()) })
  }

  /** Leaves only the people, for the flat colours of an impact. */
  bare(on: boolean) {
    for (const layer of [this.back, this.front, this.air]) layer.setVisible(!on)
  }

  update(delta: number) {
    this.clock += delta / 1000
    for (const { image } of this.crowns) image.x = Math.sin(this.clock * 0.9) > 0.35 ? 1 : 0
    this.street.tick(delta / 1000)
    const g = this.air.clear()
    if (this.time === 'rain') return
    const color = this.time === 'evening' ? tint('mango', 4) : tint('wall', 5)
    for (const m of this.motes) {
      m.x += (delta / 1000) * 3 * m.s
      m.y += Math.sin(this.clock * m.s + m.x) * 0.05
      if (m.x > 560) m.x = 110
      if (Math.sin(this.clock * m.s * 1.7 + m.y) > -0.2) g.fillStyle(color).fillRect(Math.round(m.x), Math.round(m.y), 1, 1)
    }
  }
}
