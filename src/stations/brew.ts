import Phaser from 'phaser'
import { hum, play, playNote } from '../audio/audio'
import { IDEAL_STEEP, SCOOPS, WATER_LINE, type Step } from '../core/bench'
import type { Tea } from '../core/drinks'
import { stream } from '../render/fx'
import { TEA_TONES } from '../render/look'
import { shade, tint } from '../render/palette'
import { Pixels } from '../render/pixels'
import { Glass } from '../render/pitcher'
import { upload } from '../render/texture'
import { trayTexture } from '../ui/skin'
import { anyTapStops, BASE_NAMES, Grounds, reach, spout, tray, wallShelf, type Gesture, type Kitchen, type Station } from './kitchen'

const RING = { x: 381, y: 228 }
const BASE = 352
const KETTLE = { x: 530, y: BASE }
/** The panel that says what to do, with the steeping bar in it. */
const PLAQUE = { x: 280, y: 361, width: 204, height: 47 }
const GAUGE = { x: 290, y: 374, width: 184 }
const STEEP_MAX = 12

/** Station 1: scoop leaves into the cloth filter, pour water, and lift the filter at the right moment. */
export class BrewStation extends Phaser.GameObjects.Container implements Station {
  private jars = new Map<Tea, Phaser.GameObjects.Image>()
  private filter: Phaser.GameObjects.Image
  private glass: Glass
  private kettle: Phaser.GameObjects.Image
  private flow: Phaser.GameObjects.Graphics
  private gauge: Phaser.GameObjects.Container
  private plaque: Phaser.GameObjects.Image
  private grounds: Grounds
  private pointer: Phaser.GameObjects.Graphics
  private label: Phaser.GameObjects.BitmapText
  private pouring: ReturnType<typeof hum> | null = null
  private bubbling: ReturnType<typeof hum> | null = null
  private clock = 0
  private rang = false
  private puff = 0
  private busy = false

  constructor(private kitchen: Kitchen) {
    const { scene } = kitchen
    super(scene, 0, 0)
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.add(o), o)
    wallShelf(kitchen, this, ['carton-milk', 'bowl', 'tin'], 400)
    this.grounds = new Grounds(scene, this)
    tray(kitchen, this, 'stone', 68, 312, 140 + (kitchen.stock.teas.length - 1) * 58, 354)
    tray(kitchen, this, 'slate', 330, 318, 476, 356)
    tray(kitchen, this, 'stone', 490, 322, 578, 358)
    kitchen.stock.teas.forEach((tea, i) => {
      const jar = add(scene.add.image(104 + i * 58, 338, 'props', `jar-${tea}`).setOrigin(0.5, 1))
      this.grounds.under(jar, 46, 0, { depth: 11, dy: -4 })
      reach(jar, { down: (p) => this.takeScoop(tea, jar, p) })
      add(scene.add.bitmapText(jar.x, 343, 'small', BASE_NAMES[tea].split(' ')[0]!).setOrigin(0.5, 0).setTint(tint('ink', 1)))
      this.jars.set(tea, jar)
    })
    add(scene.add.image(350, BASE, 'props', 'stand').setOrigin(0, 1))
    this.glass = add(new Glass(scene, 380, BASE - 12, 'pitcher'))
    this.filter = add(scene.add.image(356, 220, 'props', 'filter').setOrigin(0))
    reach(this.filter, { tap: () => this.lift() }, 14)
    this.flow = add(scene.add.graphics())
    this.kettle = add(scene.add.image(KETTLE.x, KETTLE.y, 'props', 'kettle').setOrigin(0.5, 1))
    this.grounds.under(this.kettle, 46, 0, { depth: 11, dy: -4 })
    reach(this.kettle, { down: () => this.startPour(), up: () => this.stopPour() }, 8)
    scene.input.on('pointerup', this.release, this)
    this.plaque = add(scene.add.image(PLAQUE.x, PLAQUE.y, trayTexture(scene, PLAQUE.width, PLAQUE.height, 'slate')).setOrigin(0))
    this.gauge = add(scene.add.container(GAUGE.x, GAUGE.y))
    this.gauge.add(scene.add.image(0, 0, this.paintGauge()).setOrigin(0))
    this.pointer = scene.add.graphics()
    this.gauge.add(this.pointer)
    this.label = add(scene.add.bitmapText(382, 396, 'small', '').setOrigin(0.5, 0).setTint(tint('wall', 5)))
    this.refresh()
  }

  private release() {
    this.stopPour()
  }

  destroy(fromScene?: boolean) {
    this.pouring?.stop()
    this.bubbling?.stop()
    this.kitchen.scene.input.off('pointerup', this.release, this)
    super.destroy(fromScene)
  }

  /** Tea colour cards from pale to bitter, with a gold bracket around the perfect moment. */
  private paintGauge() {
    const { gear } = this.kitchen
    const p = new Pixels(GAUGE.width, 20)
    const at = (seconds: number) => Math.round((seconds / STEEP_MAX) * (GAUGE.width - 8)) + 4
    for (let y = 3; y < 17; y++)
      for (let x = 1; x < GAUGE.width - 1; x++) {
        const t = ((x - 4) / (GAUGE.width - 8)) * STEEP_MAX
        const off = t - IDEAL_STEEP
        const step = t < IDEAL_STEEP - gear.steepGood ? shade('mango', 4) : off > gear.steepGood ? shade('cocoa', 0) : Math.abs(off) <= gear.steepPerfect ? shade('red', 1.6) : off < 0 ? shade('cha', 3) : shade('red', 0)
        const light = y < 6 ? 1 : y > 13 ? -1 : 0
        const lit = (c: typeof step) => c.map((v) => Math.max(0, Math.min(255, v + light * 22))) as unknown as typeof step
        p.set(x, y, y === 3 || y === 16 || x === 1 || x === GAUGE.width - 2 ? shade('ink', 0) : lit(step))
      }
    const [a, b] = [at(IDEAL_STEEP - gear.steepPerfect), at(IDEAL_STEEP + gear.steepPerfect)]
    for (const y of [0, 1, 18, 19]) p.row(a - 2, b + 2, y, shade('mango', y % 2 ? 3 : 4))
    for (let y = 0; y < 20; y++) for (const x of [a - 2, a - 1, b + 1, b + 2]) p.set(x, y, shade('mango', 4))
    return upload(this.scene, `steep-${gear.steepGood}-${gear.steepPerfect}`, p)
  }

  private takeScoop(tea: Tea, jar: Phaser.GameObjects.Image, pointer: Phaser.Input.Pointer) {
    if (this.busy) return
    const { scene, bench, fx } = this.kitchen
    if (bench.brew.time !== null) return
    this.busy = true
    play('scoop')
    const scoop = scene.add.image(jar.x, jar.y - 62, 'props', `scoop-${tea}`)
    this.add(scoop)
    fx.spray(jar.x + this.offset(), jar.y - 60, TEA_TONES[tea].plain.ramp, 1, 6, { spread: 24, up: 50, size: 1 })
    let dragging = true
    const follow = (p: Phaser.Input.Pointer) => {
      if (dragging && p.id === pointer.id && p.getDistance() > 6) scoop.setPosition(Math.round(p.worldX - this.offset()), Math.round(p.worldY - 8))
    }
    const drop = (p: Phaser.Input.Pointer) => {
      if (p.id !== pointer.id) return
      dragging = false
      scene.input.off('pointermove', follow)
      scene.input.off('pointerup', drop)
      // A tap or a drag towards the filter both work. Dropping it back near the jar cancels.
      const cancelled = p.getDistance() > 14 && scoop.x < jar.x + 30
      scene.tweens.add({
        targets: scoop, x: cancelled ? jar.x : RING.x + 14, y: cancelled ? jar.y - 50 : RING.y - 18, duration: 150, ease: 'Quad.out',
        onComplete: () => {
          this.busy = false
          if (!cancelled && bench.scoop(tea)) {
            playNote('scoop', bench.brew.scoops - 1)
            fx.spray(RING.x + this.offset(), RING.y - 8, TEA_TONES[tea].plain.ramp, 1, 10, { spread: 26, up: 40, size: 2 })
            this.kitchen.changed('scoop')
          }
          scoop.destroy()
        },
      })
    }
    scene.input.on('pointermove', follow)
    scene.input.on('pointerup', drop)
  }

  /** Effects live on the screen, the station on a sliding sheet. */
  private offset() {
    return this.getWorldTransformMatrix().tx
  }

  private startPour() {
    const { bench } = this.kitchen
    if (this.pouring) return this.stopPour(true)
    if (!bench.brew.tea || bench.brew.time !== null || bench.brew.water >= 1) {
      play('tap', { pitch: 0.7 })
      this.scene.tweens.add({ targets: this.kettle, x: KETTLE.x + 2, duration: 45, yoyo: true, repeat: 1 })
      return
    }
    this.pouring = hum('pour')
    anyTapStops(this.kitchen, () => this.pouring, () => this.stopPour(true))
    const tip = spout('kettle', 30)
    this.kettle.setFrame('kettle-30').setOrigin(0.5).setPosition(Math.round(RING.x - tip.x), Math.round(RING.y - 26 - tip.y))
  }

  private stopPour(force = false) {
    if (!this.pouring || (this.kitchen.tapToPour && !force)) return
    this.pouring.stop()
    this.pouring = null
    this.flow.clear()
    this.kettle.setFrame('kettle').setOrigin(0.5, 1).setPosition(KETTLE.x, KETTLE.y)
    this.kitchen.bench.releaseKettle()
    if (this.kitchen.bench.brew.time !== null) {
      this.rang = false
      this.bubbling = hum('steep')
    }
    this.kitchen.changed('water')
  }

  private lift() {
    const { bench, fx, scene } = this.kitchen
    const tea = bench.brew.tea
    const quality = bench.lift()
    if (quality === null || !tea) return
    this.bubbling?.stop()
    this.bubbling = null
    this.busy = true
    play('lift')
    const x = RING.x + this.offset()
    scene.tweens.add({ targets: this.filter, y: 176, duration: 170, ease: 'Back.out', yoyo: true, hold: 260 })
    fx.spray(x, 286, TEA_TONES[tea].plain.ramp, 1.5, 12, { spread: 12, up: 10 })
    if (quality > 0.93) {
      play('ready')
      fx.show('flick', x, 280, { fps: 12 })
      void fx.banner('Perfect steep!', x, 250, 'teal', 620)
    }
    scene.time.delayedCall(720, () => {
      this.busy = false
      this.kitchen.changed('lift')
      this.kitchen.go('mix')
    })
  }

  refresh() {
    const { brew } = this.kitchen.bench
    this.filter.setFrame(brew.tea ? `filter-${brew.tea}${brew.time !== null ? '-wet' : ''}` : 'filter')
    this.gauge.setVisible(brew.time !== null)
    const scoops = brew.scoops ? `${brew.scoops} of ${SCOOPS} scoops` : ''
    const text = brew.time !== null ? 'Lift the filter inside the gold marks' : brew.water > 0 ? 'Pour to the line' : scoops
    this.label.setText(text)
    this.label.setY(brew.time !== null ? 396 : 380)
    this.plaque.setVisible(text !== '')
  }

  tick(seconds: number) {
    this.clock += seconds
    this.grounds.tick()
    const { bench, fx, gear } = this.kitchen
    const { brew } = bench
    if (this.pouring) {
      if (!bench.pourWater(seconds * 0.42 * gear.pourSpeed)) this.stopPour(true)
      else {
        this.pouring.rate(0.85 + brew.water * 0.5)
        this.flow.clear()
        stream(this.flow, RING.x, RING.y - 26, RING.y - 2, 'blue', 4, 5, this.clock)
        stream(this.flow, RING.x, 280, this.glass.y - this.glass.fillHeight(brew.water * 0.92), TEA_TONES[brew.tea!].plain.ramp, TEA_TONES[brew.tea!].plain.tone + 1.4, 3, this.clock + 1)
        if ((this.puff -= seconds) < 0) {
          this.puff = 0.2
          fx.show('splash', RING.x + this.offset(), RING.y - 10, { fps: 20 })
        }
      }
    }
    if (brew.time !== null && !this.busy) {
      bench.steep(seconds)
      const x = 4 + Math.min(1, brew.time / STEEP_MAX) * (GAUGE.width - 8)
      this.drawPointer(Math.round(x), Math.abs(brew.time - IDEAL_STEEP) <= gear.steepPerfect)
      if (!this.rang && brew.time >= IDEAL_STEEP - gear.steepPerfect) {
        this.rang = true
        if (gear.bell) play('ready', { volume: 0.7 })
        fx.show('flick', RING.x + this.offset(), 262, { fps: 10 })
      }
      if ((this.puff -= seconds) < 0) {
        this.puff = 0.55
        fx.show('steam', RING.x + this.offset() + (Math.random() - 0.5) * 16, 200, { fps: 9 })
      }
    }
    const tone = brew.tea ? TEA_TONES[brew.tea].plain : null
    // The colour deepens from pale straw to the tea's own shade, then goes too dark.
    const steeped = brew.time === null ? 0 : brew.time / IDEAL_STEEP
    if (tone) this.glass.fill(brew.water * 0.92, tone.ramp, tone.tone + 2.4 * (1 - Math.min(1, steeped)) - Math.max(0, steeped - 1.15) * 2, this.pouring ? Math.sin(this.clock * 14) * 1.5 : 0)
    else this.glass.fill(0)
    if (brew.tea && brew.time === null) this.drawLine()
    else if (!this.pouring) this.flow.clear()
  }

  /** A fat arrow that bobs along the bar. Between the gold marks it turns gold and the frame blinks. */
  private drawPointer(x: number, now: boolean) {
    const y = -7 - Math.round(Math.abs(Math.sin(this.clock * (now ? 11 : 5))) * 3)
    const g = this.pointer.clear()
    if (now && Math.floor(this.clock * 7) % 2) {
      const at = (s: number) => Math.round((s / STEEP_MAX) * (GAUGE.width - 8)) + 4
      const [a, b] = [at(IDEAL_STEEP - this.kitchen.gear.steepPerfect), at(IDEAL_STEEP + this.kitchen.gear.steepPerfect)]
      g.lineStyle(1, tint('white', 3)).strokeRect(a - 2.5, -0.5, b - a + 6, 21)
    }
    // Rows of whole pixels, so the arrow is as crisp as everything else.
    for (let i = 0; i < 9; i++) g.fillStyle(tint('ink', 0)).fillRect(x - 8 + i, y + i, 17 - i * 2, 2)
    for (let i = 0; i < 7; i++) g.fillStyle(now ? tint('mango', i < 2 ? 4 : 3) : tint('white', i < 2 ? 3 : 2)).fillRect(x - 6 + i, y + 1 + i, 13 - i * 2, 1)
  }

  private drawLine() {
    if (!this.pouring) this.flow.clear()
    const y = this.glass.y - this.glass.fillHeight(WATER_LINE * 0.92)
    for (let x = -20; x < 21; x += 4) this.flow.fillStyle(tint('red', 1.6)).fillRect(this.glass.x + x, y + Math.round(11 * Math.sqrt(1 - (x / 21) ** 2)), 2, 1)
  }

  gesture(step: Step): Gesture {
    if (step.do === 'scoop') {
      const jar = this.jars.get(step.target as Tea)!
      return this.busy ? { kind: 'wait' } : { kind: 'drag', x: jar.x, y: jar.y - 34, to: { x: RING.x, y: RING.y } }
    }
    if (step.do === 'water') return { kind: 'hold', x: KETTLE.x, y: KETTLE.y - 24 }
    if (step.do === 'lift' && !this.busy) return { kind: 'tap', x: RING.x, y: RING.y + 24 }
    return { kind: 'wait' }
  }
}
