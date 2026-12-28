import Phaser from 'phaser'
import { DECOR_ORDER } from '../content/decor'
import { tint } from './palette'
import { groundTexture } from '../ui/skin'
import { Street } from './street'

export type Time = 'morning' | 'noon' | 'evening' | 'rain'
const FRONT = new Set(['till', 'cups'])

type Facing = 'l' | 'r' | 'b'

/** Where people can sit once there is something to sit on: the furniture, the middle of the seat, and which way it faces. */
const SEATS: { slot: string; x: number; y: number; facing: Facing }[] = [
  { slot: 'chairs', x: 92, y: 324, facing: 'r' }, { slot: 'chairs', x: 196, y: 323, facing: 'l' }, { slot: 'stools', x: 112, y: 262, facing: 'b' },
  { slot: 'chairs', x: 536, y: 318, facing: 'r' }, { slot: 'chairs', x: 640, y: 320, facing: 'l' }, { slot: 'bench', x: 436, y: 316, facing: 'r' },
  { slot: 'stools', x: 160, y: 262, facing: 'b' }, { slot: 'bench', x: 276, y: 317, facing: 'l' },
]
const GUESTS = 12

/** The shop seen from behind the counter. People stand between the furniture and the counter. */
export class Room extends Phaser.GameObjects.Container {
  readonly people: Phaser.GameObjects.Container
  /** Drawn over the counter: arms that rest on it. */
  readonly resting: Phaser.GameObjects.Container
  /** Drawn behind the people: bursts and impact colours. */
  readonly glow: Phaser.GameObjects.Container
  private back: Phaser.GameObjects.Container
  private front: Phaser.GameObjects.Container
  private air: Phaser.GameObjects.Graphics
  private street!: Street
  private crowns: { image: Phaser.GameObjects.Image; phase: number }[] = []
  private motes = Array.from({ length: 16 }, (_, i) => ({ x: 120 + ((i * 97) % 420), y: 110 + ((i * 53) % 210), s: 0.4 + ((i * 7) % 5) / 6 }))
  private guests: { image: Phaser.GameObjects.Image; look: string; facing: Facing; next: number; act: string; words: number }[] = []
  private clock = 0

  constructor(
    scene: Phaser.Scene,
    public time: Time,
    private placed: Record<string, string>,
    /** Who has dropped in today. The same number always brings the same guests; -1 leaves the seats empty. */
    private crowd = -1,
  ) {
    super(scene, 0, 0)
    this.back = this.layer(false)
    this.glow = scene.add.container()
    this.people = scene.add.container()
    this.front = this.layer(true)
    this.resting = scene.add.container()
    this.air = scene.add.graphics()
    this.add([this.back, this.glow, this.people, this.front, this.resting, this.air])
    scene.add.existing(this)
  }

  private layer(front: boolean) {
    const { scene } = this
    const atlas = `decor-${this.time}`
    const box = scene.add.container()
    if (!front) {
      this.crowns = []
      this.guests = []
      box.add(scene.add.image(0, 0, `room-${this.time}`).setOrigin(0))
      this.street = new Street(scene, this.time)
      box.add(this.street)
    } else box.add(scene.add.image(0, 0, atlas, 'counter').setOrigin(0))
    for (const slot of DECOR_ORDER) {
      const style = this.placed[slot]
      if (!style || FRONT.has(slot) !== front) continue
      // On a stool people turn their back to us, so the seat goes over them.
      if (!front && slot === 'stools') this.seat(box, slot)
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
      if (!front && slot !== 'stools') this.seat(box, slot)
    }
    return box
  }

  /** Puts today's guests on a piece of furniture, right after it is drawn. */
  private seat(box: Phaser.GameObjects.Container, slot: string) {
    if (this.crowd < 0) return
    const busy = this.time === 'morning' ? 4 : this.time === 'noon' ? 7 : 5
    SEATS.forEach((seat, i) => {
      if (seat.slot !== slot || (i + this.crowd * 3) % SEATS.length >= busy) return
      const look = `crowd-${((this.crowd * 5 + i * 7) % GUESTS) + 1}`
      const image = this.scene.add.image(seat.x - 34, seat.y - 68, 'people', `${look}-sit-${seat.facing}`).setOrigin(0)
      if (seat.facing !== 'b') {
        // Shade on the seat, and on the floor under the shoes.
        const feet = seat.x + (seat.facing === 'r' ? 12 : -13)
        box.add(this.scene.add.image(seat.x - 17, seat.y - 9, groundTexture(this.scene, 32, 12, false)).setOrigin(0))
        box.add(this.scene.add.image(feet - 13, seat.y + 26, groundTexture(this.scene, 26, 8, false)).setOrigin(0))
      }
      box.add(image)
      if (seat.facing !== 'b') this.guests.push({ image, look, facing: seat.facing, next: 1 + i * 0.7, act: '', words: 0 })
    })
  }

  /** Guests blink, sip and chat, one small pose at a time. */
  private live(guest: Room['guests'][number], seconds: number) {
    guest.next -= seconds
    if (guest.next > 0) return
    if (guest.act === 'talk' && guest.words > 0) {
      guest.words--
      guest.act = ''
      guest.next = 0.09 + Math.random() * 0.1
    } else if (guest.words > 0) {
      guest.act = 'talk'
      guest.next = 0.12
    } else if (guest.act) {
      guest.act = ''
      guest.next = 1.2 + Math.random() * 3
    } else {
      const roll = Math.random()
      guest.act = roll < 0.5 ? 'blink' : roll < 0.75 ? 'sip' : 'talk'
      guest.next = guest.act === 'sip' ? 1.5 : 0.12
      if (guest.act === 'talk') guest.words = 5 + Math.floor(Math.random() * 7)
    }
    const pose = guest.act === 'sip' ? `sip-${guest.facing}` : `sit-${guest.facing}${guest.act && `-${guest.act}`}`
    guest.image.setFrame(`${guest.look}-${pose}`)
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
    for (const guest of this.guests) this.live(guest, delta / 1000)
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
