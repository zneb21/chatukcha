import Phaser from 'phaser'
import { DECOR_ORDER } from '../content/decor'
import { seating, TABLES } from '../core/clock'
import { tint } from './palette'
import { atlasFor } from './person'
import { groundTexture } from '../ui/skin'
import { Street } from './street'

export type Time = 'morning' | 'noon' | 'evening' | 'rain'
const FRONT = new Set(['till', 'cups'])

type Facing = 'l' | 'r' | 'b'

/** Where people can sit once there is something to sit on: the furniture, the middle of the seat, and which way it faces. */
const SEATS: { slot: string; x: number; y: number; facing: Facing }[] = [
  { slot: 'chairs', x: 92, y: 324, facing: 'r' }, { slot: 'chairs', x: 196, y: 323, facing: 'l' }, { slot: 'stools', x: 112, y: 262, facing: 'b' },
  { slot: 'chairs', x: 536, y: 318, facing: 'r' }, { slot: 'chairs', x: 640, y: 320, facing: 'l' }, { slot: 'bench', x: 436, y: 316, facing: 'r' },
  { slot: 'stools', x: 160, y: 262, facing: 'b' }, { slot: 'bench', x: 292, y: 320, facing: 'l' },
]
interface Guest {
  /** The person, with the shade on the seat and on the floor. */
  body: Phaser.GameObjects.Container
  image: Phaser.GameObjects.Image
  look: string
  facing: Facing
  seat: number
  mate: Guest | undefined
  next: number
  poses: [string, number][]
}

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
  private guests: Guest[] = []
  /** Where guests are drawn, for each piece of furniture that stands in the room. */
  private spots = new Map<string, Phaser.GameObjects.Container>()
  private clock = 0

  constructor(
    scene: Phaser.Scene,
    public time: Time,
    private placed: Record<string, string>,
    /** Who has been served today, one party after the other. They are the ones who sit at the tables. */
    private parties: readonly (readonly string[])[] = [],
  ) {
    super(scene, 0, 0)
    this.back = this.layer(false)
    this.glow = scene.add.container()
    this.people = scene.add.container()
    this.front = this.layer(true)
    this.resting = scene.add.container()
    this.air = scene.add.graphics()
    this.fill()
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
      this.spots.clear()
      box.add(scene.add.image(0, 0, `room-${this.time}`).setOrigin(0))
      this.street = new Street(scene, this.time)
      box.add(this.street)
    } else {
      box.add(scene.add.image(0, 0, atlas, 'counter').setOrigin(0))
      for (const name of ['ware-shop-shadow', 'ware-shop']) if (scene.textures.get(atlas).has(name)) box.add(scene.add.image(0, 0, atlas, name).setOrigin(0))
    }
    for (const slot of DECOR_ORDER) {
      const style = this.placed[slot]
      if (!style || FRONT.has(slot) !== front) continue
      // On a stool people turn their back to us, so the seat goes over them.
      if (!front && slot === 'stools') this.spot(box, slot)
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
      if (!front && slot !== 'stools') this.spot(box, slot)
    }
    return box
  }

  private spot(box: Phaser.GameObjects.Container, slot: string) {
    const spot = this.scene.add.container()
    this.spots.set(slot, spot)
    box.add(spot)
  }

  /** Everyone who has been served so far takes a seat. Whoever is in `away` stands at the counter again. */
  seat(parties: readonly (readonly string[])[], away: readonly string[] = []) {
    this.parties = parties
    this.fill(away, 500)
  }

  /** Brings the seats up to date: some people leave, others sit down, the rest stay as they are. */
  private fill(away: readonly string[] = [], fade = 0) {
    const seats = SEATS.flatMap((seat, i) => (this.spots.has(seat.slot) ? [i] : []))
    const plan = seating(this.parties, seats)
    for (const [seat, look] of plan) if (away.includes(look)) plan.delete(seat)
    this.guests = this.guests.filter((guest) => {
      if (plan.get(guest.seat) === guest.look) return true
      if (fade) this.scene.tweens.add({ targets: guest.body, alpha: 0, duration: fade, onComplete: () => guest.body.destroy() })
      else guest.body.destroy()
      return false
    })
    for (const [seat, look] of plan) {
      if (this.guests.some((guest) => guest.seat === seat)) continue
      const guest = this.sitDown(seat, look)
      if (fade) this.scene.tweens.add({ targets: guest.body.setAlpha(0), alpha: 1, duration: fade })
      this.guests.push(guest)
    }
    for (const guest of this.guests) {
      const table = TABLES.find((t) => t.includes(guest.seat))
      guest.mate = this.guests.find((g) => g !== guest && table?.includes(g.seat))
    }
  }

  private sitDown(i: number, look: string): Guest {
    const { scene } = this
    const { slot, x, y, facing } = SEATS[i]!
    const body = scene.add.container()
    if (facing !== 'b') {
      // Shade on the seat, and on the floor under the shoes.
      const feet = x + (facing === 'r' ? 12 : -13)
      body.add(scene.add.image(x - 17, y - 9, groundTexture(scene, 32, 12, false)).setOrigin(0))
      body.add(scene.add.image(feet - 13, y + 26, groundTexture(scene, 26, 8, false)).setOrigin(0))
    }
    const image = scene.add.image(x - 34, y - 68, atlasFor(scene, look), `${look}-sit-${facing}`).setOrigin(0)
    body.add(image)
    this.spots.get(slot)!.add(body)
    return { body, image, look, facing, seat: i, mate: undefined, next: 1 + i * 0.7, poses: [] }
  }

  /** Lines up a few poses for a guest: which one, and for how many seconds. */
  private plan(guest: Guest) {
    const { facing, mate } = guest
    const pause = () => 0.8 + Math.random() * 2.4
    if (facing === 'b') {
      guest.poses.push(['nod', 0.5 + Math.random()], ['sit', pause() * 2])
      return
    }
    const roll = Math.random()
    if (mate && roll < 0.45 && !mate.poses.length) {
      // One tells a story and opens a hand halfway. The other listens, nods, and drinks to it.
      const words = 8 + Math.floor(Math.random() * 8)
      for (let i = 0; i < words; i++) {
        const arm = i > words * 0.3 && i < words * 0.8 ? 'show' : 'sit'
        guest.poses.push([`${arm}|talk`, 0.12], [arm, 0.09 + Math.random() * 0.1])
      }
      mate.poses.push(['sit', words * 0.09], ['nod', 0.22], ['sit', 0.2], ['nod', 0.22], ['sit', words * 0.09], ['nod', 0.3], ['sit', 0.4])
    } else if (roll < 0.62) guest.poses.push(['lift', 0.13], ['sip', 1.3], ['lift', 0.15])
    else guest.poses.push(['sit|blink', 0.12])
    guest.poses.push(['sit', pause()])
  }

  private live(guest: Guest, seconds: number) {
    guest.next -= seconds
    if (guest.next > 0) return
    if (!guest.poses.length) this.plan(guest)
    const [name, hold] = guest.poses.shift()!
    const [act, face] = name.split('|')
    guest.next = hold
    guest.image.setFrame(`${guest.look}-${act}-${guest.facing}${face ? `-${face}` : ''}`)
  }

  /** Crossfades to another time of day, or to newly placed furniture. */
  show(time: Time, placed = this.placed, duration = 900) {
    if (time === this.time && placed === this.placed) return
    this.time = time
    this.placed = placed
    const old = [this.back, this.front]
    this.back = this.layer(false)
    this.front = this.layer(true)
    this.fill()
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
