import Phaser from 'phaser'
import { settings } from '../game/session'
import type { Person } from './person'
import type { Room } from './room'
import { shade, tint, type Ramp } from './palette'
import { hash, Pixels } from './pixels'
import { upload } from './texture'

const LENGTHS = { burst: 9, flick: 6, splash: 6, steam: 8, flame: 6, streak: 5, dust: 5 } as const
export type Effect = keyof typeof LENGTHS

interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: number
  size: number
  gravity: number
}

/** Everything that flies, splashes or flashes. One drawing style throughout: flat kanok shapes on the pixel grid. */
export class Fx {
  private bits: Bit[] = []
  private paint: Phaser.GameObjects.Graphics

  constructor(
    private scene: Phaser.Scene,
    readonly layer: Phaser.GameObjects.Container,
  ) {
    this.paint = scene.add.graphics()
    layer.add(this.paint)
  }

  /** Plays a drawn animation once, or keeps it going when `loop` is set. */
  show(kind: Effect, x: number, y: number, options: { fps?: number; loop?: boolean; tint?: number; flip?: boolean; parent?: Phaser.GameObjects.Container } = {}) {
    const key = `fx-${kind}-${options.loop ? 'loop' : 'once'}`
    const { anims } = this.scene
    if (!anims.exists(key))
      anims.create({ key, frames: Array.from({ length: LENGTHS[kind] }, (_, i) => ({ key: 'effects', frame: `${kind}-${i}` })), frameRate: 14, repeat: options.loop ? -1 : 0 })
    const sprite = this.scene.add.sprite(Math.round(x), Math.round(y), 'effects', `${kind}-0`)
    ;(options.parent ?? this.layer).add(sprite)
    if (options.tint !== undefined) sprite.setTint(options.tint)
    if (options.flip) sprite.setFlipX(true)
    sprite.play({ key, frameRate: options.fps ?? 14 })
    if (!options.loop) sprite.once('animationcomplete', () => sprite.destroy())
    return sprite
  }

  /** Drops and crumbs that jump out and fall. */
  spray(x: number, y: number, ramp: Ramp, step: number, count: number, options: { spread?: number; up?: number; size?: number; gravity?: number } = {}) {
    const { spread = 50, up = 90, size = 2, gravity = 320 } = options
    for (let i = 0; i < (settings.calm ? count / 3 : count); i++)
      this.bits.push({
        x, y, gravity,
        vx: (Math.random() - 0.5) * 2 * spread,
        vy: -up * (0.4 + Math.random() * 0.8),
        life: 0.35 + Math.random() * 0.35,
        color: tint(ramp, step + (Math.random() - 0.4) * 2),
        size: Math.random() < 0.4 ? 1 : size,
      })
  }

  /** A short held breath: everything stops, so the hit can be felt. */
  freeze(ms: number) {
    if (settings.calm) return
    const { tweens, anims } = this.scene
    tweens.timeScale = 0
    anims.globalTimeScale = 0
    this.scene.game.events.once('step', () => {})
    window.setTimeout(() => {
      tweens.timeScale = 1
      anims.globalTimeScale = 1
    }, ms)
  }

  /** Two flat colours for two frames, then a paper sunburst with flames flying off it. */
  impact(x: number, y: number, view: { left: number; top: number; width: number; height: number }, room: Room, figure: Person) {
    if (settings.calm) {
      this.show('flick', x, y)
      return
    }
    const block = this.scene.add.rectangle(view.left, view.top, view.width, view.height, tint('mango', 3)).setOrigin(0)
    room.glow.add(block)
    room.bare(true)
    figure.flash('ink', 1)
    this.freeze(110)
    window.setTimeout(() => {
      if (!block.scene) return
      block.setFillStyle(tint('mango', 4))
      figure.flash('cha', 2)
    }, 60)
    window.setTimeout(() => {
      if (!block.scene) return
      block.destroy()
      room.bare(false)
      figure.flash(null)
      this.show('burst', x, y, { fps: 12, parent: room.glow })
      this.show('streak', x - 170, y - 10, { fps: 13 })
      this.show('streak', x + 170, y + 14, { fps: 13, flip: true })
    }, 120)
  }

  /** Paper flames that rock down through the room. */
  petals(view: { left: number; top: number; width: number }, count = 26) {
    const names = ['petal-gold', 'petal-teal', 'petal-pink']
    for (let i = 0; i < (settings.calm ? 6 : count); i++) {
      const x = view.left + Math.random() * view.width
      const petal = this.scene.add.image(x, view.top - 12, 'effects', names[i % 3]!)
      this.layer.add(petal)
      const sway = 10 + Math.random() * 18
      const phase = Math.random() * 6
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: 1700 + Math.random() * 1500, delay: Math.random() * 500,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 1
          petal.setPosition(Math.round(x + Math.sin(phase + t * 8) * sway), Math.round(view.top - 12 + t * 330)).setFlipX(Math.cos(phase + t * 8) > 0)
        },
        onComplete: () => petal.destroy(),
      })
    }
  }

  /** Words on a brush-stroke ribbon with flame tails. It unrolls, holds and tears away. */
  banner(text: string, x: number, y: number, ramp: Ramp = 'red', hold = 900) {
    const label = this.scene.add.bitmapText(0, 0, 'big', text).setTint(tint('wall', 5))
    const width = Math.ceil(label.width) + 64
    const cloth = this.scene.add.image(0, 0, ribbonTexture(this.scene, width, ramp))
    label.setPosition(-Math.round(label.width / 2), -9)
    const box = this.scene.add.container(x, y, [cloth, label])
    this.layer.add(box)
    label.setVisible(false)
    const crop = (part: number) => cloth.setCrop(Math.round((width * (1 - part)) / 2), 0, Math.round(width * part), 40)
    crop(0)
    return new Promise<void>((resolve) => {
      this.scene.tweens.addCounter({ from: 0, to: 1, duration: settings.calm ? 1 : 170, ease: 'Quad.out', onUpdate: (t) => crop(t.getValue() ?? 1), onComplete: () => label.setVisible(true) })
      this.scene.time.delayedCall(hold, () => {
        this.scene.tweens.add({ targets: box, y: y - 14, alpha: 0, duration: 200, ease: 'Quad.in', onComplete: () => (box.destroy(), resolve()) })
      })
    })
  }

  /** Coins that hop from the customer to the till. */
  coins(from: { x: number; y: number }, to: { x: number; y: number }, count: number, landed: (index: number) => void) {
    for (let i = 0; i < count; i++) {
      const coin = this.scene.add.image(from.x, from.y, 'props', 'icon-coin')
      this.layer.add(coin)
      const high = 40 + Math.random() * 30
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: 430, delay: i * 55, ease: 'Sine.in',
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 1
          coin.setPosition(Math.round(from.x + (to.x - from.x) * t), Math.round(from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * high)).setScale(Math.abs(Math.cos(t * 9)) < 0.35 ? 0.5 : 1, 1)
        },
        onComplete: () => {
          coin.destroy()
          landed(i)
        },
      })
    }
  }

  update(delta: number) {
    const s = delta / 1000
    this.paint.clear()
    this.bits = this.bits.filter((b) => (b.life -= s) > 0)
    for (const b of this.bits) {
      b.vy += b.gravity * s
      b.x += b.vx * s
      b.y += b.vy * s
      this.paint.fillStyle(b.color).fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size)
    }
  }
}

/** A painted ribbon with split, curling ends. */
export function ribbonTexture(scene: Phaser.Scene, width: number, ramp: Ramp): string {
  const key = `ribbon-${ramp}-${width}`
  if (scene.textures.exists(key)) return key
  const h = 40
  const p = new Pixels(width, h)
  for (let x = 0; x < width; x++) {
    const t = x / width
    const mid = h / 2 + Math.sin(t * Math.PI * 2 + 0.4) * 3
    const end = Math.min(x, width - 1 - x)
    const half = 12 - (end < 22 ? (22 - end) * 0.42 : 0)
    // Dry bristles leave gaps near the ends.
    for (let y = Math.round(mid - half); y <= mid + half; y++) {
      const dry = end < 26 && hash(x >> 3, y, 4) > 0.45 + end / 40
      if (dry) continue
      const edge = y <= mid - half + 1 ? 1 : y >= mid + half - 2 ? -1 : 0
      const streak = hash(y, 3, 9) > 0.8 && hash(x >> 4, y, 2) > 0.4 ? 0.8 : 0
      p.set(x, y, shade(ramp, 1.6 + edge + streak))
    }
    // The hooked flame at each tip.
    if (end < 14) {
      const lift = Math.round(Math.sin((end / 14) * Math.PI) * 6)
      for (let k = 0; k < 3; k++) p.set(x, mid - 9 - lift + k, shade('mango', 3 - k * 0.5))
    }
  }
  return upload(scene, key, p)
}

/** Falling liquid, drawn as a ribbon that thins as it drops. */
export function stream(g: Phaser.GameObjects.Graphics, x: number, y0: number, y1: number, ramp: Ramp, tone: number, width: number, clock: number) {
  const length = Math.max(1, y1 - y0)
  for (let y = Math.round(y0); y <= y1; y++) {
    const t = (y - y0) / length
    const w = Math.max(1, Math.round(width * (1 - 0.45 * t) + Math.sin(y * 0.35 - clock * 26) * 0.8))
    const left = Math.round(x - w / 2 + Math.sin(y * 0.06 - clock * 9) * 0.7)
    g.fillStyle(tint(ramp, tone)).fillRect(left, y, w, 1)
    if (w > 2) g.fillStyle(tint(ramp, tone + 1.2)).fillRect(left + 1, y, 1, 1)
    if (w > 3) g.fillStyle(tint(ramp, tone - 0.9)).fillRect(left + w - 1, y, 1, 1)
  }
}
