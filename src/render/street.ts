import Phaser from 'phaser'
import { settings } from '../game/session'
import { tint, type Ramp } from './palette'
import type { Time } from './room'

/** The glass between the window bars, in sheet coordinates: left, right. */
const PANES = [[20, 64], [68, 115], [119, 166]] as const
const GLASS = { top: 108, bottom: 222 }
const SKY = { top: 84, bottom: 108 }
const PAVEMENT = 234

interface Walker {
  kind: 'person' | 'jeepney'
  x: number
  speed: number
  tall: number
  shirt: Ramp
  skin: number
  hair: Ramp
  legs: Ramp
  bag: boolean
  phase: number
}

const CLOTHES: Ramp[] = ['berry', 'teal', 'mango', 'blue', 'ube', 'pink', 'red', 'moss']
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!

/** Life outside the glass: people going past, now and then a jeepney, and the rain. */
export class Street extends Phaser.GameObjects.Graphics {
  private walkers: Walker[] = []
  private next = 0.5
  private clock = 0
  private drops = Array.from({ length: 46 }, () => ({ x: Math.random() * 170, y: Math.random() * 120, v: 210 + Math.random() * 120 }))

  constructor(
    scene: Phaser.Scene,
    public time: Time,
  ) {
    super(scene)
  }

  /** A block that only shows where there is glass. */
  private block(x: number, y: number, w: number, h: number, ramp: Ramp, step: number, sky = false) {
    const dim = this.time === 'evening' ? 1.4 : this.time === 'rain' ? 0.8 : 0
    this.fillStyle(tint(ramp, Math.max(0, step - dim)))
    x = Math.round(x)
    y = Math.round(y)
    for (const area of sky ? [SKY, GLASS] : [GLASS]) {
      const top = Math.max(y, area.top)
      const bottom = Math.min(y + h, area.bottom)
      if (bottom <= top) continue
      for (const [from, to] of PANES) {
        // The top corners of the glass are round.
        const left = Math.max(x, area === SKY ? Math.max(from, 34) : from)
        const right = Math.min(x + w, area === SKY ? Math.min(to, 152) : to)
        if (right > left) this.fillRect(left, top, right - left, bottom - top)
      }
    }
  }

  private person(w: Walker) {
    const stride = Math.sin(this.clock * Math.abs(w.speed) * 0.42 + w.phase)
    const x = w.x
    const foot = PAVEMENT
    const top = foot - w.tall + (Math.abs(stride) > 0.7 ? 1 : 0)
    const way = Math.sign(w.speed)
    // Legs swing past each other, then body, head and hair.
    this.block(x + stride * 3 - 1, foot - 13, 3, 13, w.legs, 1)
    this.block(x - stride * 3 - 1, foot - 13, 3, 13, w.legs, 2)
    this.block(x - 4, top + 9, 9, w.tall - 21, w.shirt, 2)
    this.block(way > 0 ? x + 2 : x - 4, top + 9, 3, w.tall - 21, w.shirt, 3)
    this.block(x - stride * 4 - 1, top + 12, 3, 9, w.shirt, 1)
    this.block(x - 3, top, 7, 8, 'wood', w.skin)
    this.block(x - 3, top - 2, 7, 4, w.hair, 1)
    this.block(way > 0 ? x - 4 : x + 2, top - 1, 3, 7, w.hair, 1)
    if (w.bag) this.block(x - way * 6 - 2, top + 11, 5, 9, 'red', 2)
    if (this.time !== 'rain') return
    for (let i = 0; i < 6; i++) this.block(x - 4 - i * 2.2, top - 13 + i, 9 + i * 4.4, 2, w.shirt, i < 2 ? 4 : 3)
    this.block(x + way * 4, top - 7, 1, 20, 'ink', 1)
  }

  private jeepney(w: Walker) {
    const x = w.x
    const y = PAVEMENT - 27 + (Math.floor(this.clock * 7) % 2)
    this.block(x, y, 58, 3, 'stone', 4)
    this.block(x + 2, y + 3, 54, 9, 'ink', 1)
    for (let i = 0; i < 5; i++) {
      this.block(x + 5 + i * 9, y + 3, 7, 8, 'teal', 1)
      this.block(x + 7 + i * 9, y + 6, 4, 5, 'wood', 3 - (i % 3))
    }
    this.block(x, y + 11, 68, 4, 'mango', 3)
    this.block(x, y + 15, 70, 6, 'red', 2)
    this.block(x, y + 17, 70, 1, 'mango', 4)
    this.block(x + 58, y + 9, 12, 8, 'stone', 4)
    this.block(x + 68, y + 13, 3, 3, 'mango', 5)
    for (const wx of [10, 54]) {
      this.block(x + wx, y + 18, 9, 8, 'ink', 1)
      this.block(x + wx + 3, y + 21, 3, 3, 'stone', 3)
    }
  }

  tick(seconds: number) {
    this.clock += seconds
    this.next -= seconds
    if (this.next <= 0 && this.walkers.length < 5) {
      this.next = (this.time === 'rain' ? 4 : 2) + Math.random() * 5
      const kind = Math.random() < 0.14 ? 'jeepney' : 'person'
      const right = kind === 'jeepney' || Math.random() < 0.5
      this.walkers.push({
        kind, x: right ? -72 : 176, speed: (right ? 1 : -1) * (kind === 'jeepney' ? 46 : 13 + Math.random() * 14),
        tall: 33 + Math.floor(Math.random() * 7), shirt: pick(CLOTHES), skin: 2 + Math.random() * 2.4, hair: pick(['ink', 'ink', 'cocoa'] as const), legs: pick(['ink', 'blue', 'cocoa'] as const), bag: Math.random() < 0.4, phase: Math.random() * 6,
      })
    }
    this.clear()
    for (const w of this.walkers) {
      w.x += w.speed * seconds
      if (w.kind === 'jeepney') this.jeepney(w)
      else this.person(w)
    }
    this.walkers = this.walkers.filter((w) => w.x > -80 && w.x < 180)
    if (this.time !== 'rain') return
    this.drops.forEach((d, i) => {
      if (settings.calm && i % 3) return
      d.y += d.v * seconds
      d.x += d.v * 0.12 * seconds
      if (d.y > 118) {
        d.y = -10
        d.x = Math.random() * 170 - 8
      }
      this.block(d.x, 96 + d.y, 1, 5 + (i % 4), 'blue', 6, true)
      if (d.y > 108 && i % 2) this.block(d.x - 2, PAVEMENT - 1, 5, 1, 'blue', 5)
    })
  }
}
