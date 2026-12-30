import Phaser from 'phaser'
import { hum, play, playNote } from '../audio/audio'
import { IDEAL_STEEP, SCOOPS, WATER_LINE, type Step } from '../core/bench'
import type { Tea } from '../core/drinks'
import { stream } from '../render/fx'
import { TEA_TONES } from '../render/look'
import { shade, tint } from '../render/palette'
import { Glass } from '../render/pitcher'
import { Dial } from '../ui/dial'
import { trayTexture } from '../ui/skin'
import { BASE_NAMES, carry, dress, Goal, Grounds, reach, Scoop, spout, stand, studs, tipFrom, tray, wallShelf, type Gesture, type Kitchen, type Station } from './kitchen'

const RING = { x: 380, y: 228 }
const BASE = 340
const KETTLE = { x: 540, y: BASE }
/** The panel that says what to do, with the steeping bar in it. */
const PLAQUE = { x: 298, y: 363, width: 188, height: 45 }
const GAUGE = { x: 306, y: 375, width: 172 }
const STEEP_MAX = 12

/** Station 1: scoop leaves into the cloth filter, pour water, and lift the filter at the right moment. */
export class BrewStation extends Phaser.GameObjects.Container implements Station {
  private jars = new Map<Tea, Phaser.GameObjects.Image>()
  private filter: Phaser.GameObjects.Image
  private glass: Glass
  private kettle: Phaser.GameObjects.Image
  private flow: Phaser.GameObjects.Graphics
  private gauge: Dial
  private plaque: Phaser.GameObjects.Image
  private grounds: Grounds
  private label: Phaser.GameObjects.BitmapText
  private pouring: ReturnType<typeof hum> | null = null
  private bubbling: ReturnType<typeof hum> | null = null
  private clock = 0
  private goal: Goal
  /** Where water leaves the kettle. */
  private from = { x: 0, y: 0 }
  private rang = false
  private puff = 0
  private busy = false
  private generation = 0

  clearFilter() {
    this.cancelAction()
    this.kitchen.bench.emptyFilter()
    this.refresh()
  }

  private cancelAction() {
    this.scene.tweens.killTweensOf(this.filter)
    this.filter.y = RING.y
    this.generation++
    this.busy = false
    this.stopPour(true)
    this.bubbling?.stop()
    this.bubbling = null
  }

  restore() {
    this.cancelAction()
    const { time } = this.kitchen.bench.brew
    this.rang = time !== null && time >= IDEAL_STEEP - this.kitchen.gear.steepPerfect
    if (time !== null) this.bubbling = hum('steep')
  }

  constructor(private kitchen: Kitchen) {
    const { scene } = kitchen
    super(scene, 0, 0)
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.add(o), o)
    wallShelf(kitchen, this, ['carton-milk', 'bowl', 'tin'], 372)
    this.grounds = new Grounds(scene, this)
    this.goal = new Goal(scene, this, () => ({ x: RING.x, y: RING.y, half: 24, foot: BASE - 20 }), 62)
    tray(kitchen, this, 'stone', 68, 312, 132 + (kitchen.stock.teas.length - 1) * 54, 366)
    tray(kitchen, this, 'slate', 326, 314, 450, 358)
    tray(kitchen, this, 'stone', 494, 318, 586, 360)
    dress(kitchen, this, this.grounds, [['plant', 616, 292], ['cloth', 604, 398], ['fruit', 100, 402]])
    kitchen.stock.teas.forEach((tea, i) => {
      const jar = add(stand(scene.add.image(98 + i * 54, 334, 'props', `jar-${tea}`), `jar-${tea}`))
      this.grounds.under(jar, 42)
      carry(kitchen, jar, jar, {
        free: () => !this.busy && kitchen.bench.brew.time === null,
        goal: this.goal,
        taken: () => {
          const scoop = this.scoopOf(tea, jar)
          this.add(scoop)
          return scoop
        },
        drop: (at) => this.addScoop(tea, jar, at),
      })
      add(scene.add.bitmapText(jar.x, 352, 'small', BASE_NAMES[tea].split(' ')[0]!).setOrigin(0.5, 0).setTint(tint('ink', 1)))
      this.jars.set(tea, jar)
    })
    const rack = add(stand(scene.add.image(RING.x, BASE, 'props', 'stand'), 'stand'))
    this.grounds.under(rack, 74)
    this.glass = add(new Glass(scene, RING.x, BASE - 4, 'pitcher').wake())
    this.filter = add(stand(scene.add.image(RING.x, RING.y, 'props', 'filter'), 'filter'))
    reach(this.filter, { tap: () => this.lift() }, 14)
    this.flow = add(scene.add.graphics())
    this.kettle = add(stand(scene.add.image(KETTLE.x, KETTLE.y, 'props', 'kettle'), 'kettle'))
    this.grounds.under(this.kettle, 48)
    carry(
      kitchen, this.kettle, this.kettle,
      {
        goal: this.goal,
        tip: tipFrom('kettle', 'kettle-30'),
        pour: { start: () => (this.startPour(), this.pouring !== null), stop: () => this.stopPour(true), flows: () => this.pouring !== null, follow: (at) => this.aim(at), done: () => this.settle() },
      },
      8,
    )
    scene.input.on('pointerup', this.release, this)
    this.plaque = add(scene.add.image(PLAQUE.x, PLAQUE.y, trayTexture(scene, PLAQUE.width, PLAQUE.height, 'slate')).setOrigin(0))
    // Tea colours from pale to bitter.
    const { steepGood: good, steepPerfect: perfect } = kitchen.gear
    this.gauge = add(
      new Dial(scene, GAUGE.x, GAUGE.y, GAUGE.width, STEEP_MAX, { from: IDEAL_STEEP - perfect, to: IDEAL_STEEP + perfect }, `steep-${good}-${perfect}`, (seconds) => {
        const off = seconds - IDEAL_STEEP
        return off < -good ? shade('mango', 4) : off > good ? shade('cocoa', 0) : Math.abs(off) <= perfect ? shade('red', 1.6) : off < 0 ? shade('cha', 3) : shade('red', 0)
      }),
    )
    const tiers = kitchen.gear.tiers
    studs(this, 433, 305, tiers.filter ?? 0)
    studs(this, 540, 345, tiers.kettle ?? 0)
    studs(this, 380, 340, tiers.pitchers ?? 0)
    if (kitchen.gear.bell) add(scene.add.image(465, 298, 'props', 'thumb-bell').setOrigin(0.5, 1).setScale(0.5))
    if (kitchen.gear.helperBrews) add(scene.add.bitmapText(303, 380, 'big', 'Mika keeps tea ready').setOrigin(0.5, 0).setTint(tint('teal', 0)))
    this.label = add(scene.add.bitmapText(392, 396, 'small', '').setOrigin(0.5, 0).setTint(tint('wall', 5)))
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

  /** A tap sends a scoop over by itself. A carried one empties where it is. */
  private addScoop(tea: Tea, jar: Phaser.GameObjects.Image, at: { x: number; y: number } | null) {
    const { scene, bench, fx } = this.kitchen
    if (this.busy || bench.brew.time !== null) return
    const generation = this.generation
    const land = () => {
      if (generation !== this.generation) return
      this.busy = false
      if (!bench.scoop(tea)) return
      playNote('scoop', bench.brew.scoops - 1)
      fx.spray(RING.x + this.offset(), RING.y - 8, TEA_TONES[tea].plain.ramp, 1, 10, { spread: 26, up: 40, size: 2 })
      this.kitchen.changed('scoop')
    }
    if (at) return land()
    this.busy = true
    const scoop = this.scoopOf(tea, jar)
    this.add(scoop.setPosition(jar.x, jar.y - 56))
    scene.tweens.add({ targets: scoop, x: RING.x + 14, y: RING.y - 18, duration: 190, ease: 'Quad.out', onComplete: () => (scoop.destroy(), land()) })
  }

  private scoopOf(tea: Tea, jar: Phaser.GameObjects.Image) {
    const { scene, fx } = this.kitchen
    play('scoop')
    fx.spray(jar.x + this.offset(), jar.y - 60, TEA_TONES[tea].plain.ramp, 1, 6, { spread: 24, up: 50, size: 1 })
    return new Scoop(scene, TEA_TONES[tea].plain.ramp, 1, tea)
  }

  /** Effects live on the screen, the station on a sliding sheet. */
  private offset() {
    return this.getWorldTransformMatrix().tx
  }

  private startPour() {
    const { bench } = this.kitchen
    if (this.pouring) return
    if (!bench.brew.tea || bench.brew.time !== null || bench.brew.water >= 1) {
      play('tap', { pitch: 0.7 })
      if (this.kettle.getData('held')) return
      this.scene.tweens.add({ targets: this.kettle, x: KETTLE.x + 2, duration: 45, yoyo: true, repeat: 1 })
      return
    }
    this.pouring = hum('pour')
    this.kettle.setFrame('kettle-30').setOrigin(0.5)
    this.aim({ x: RING.x, y: RING.y - 26 })
  }

  private aim(at: { x: number; y: number }) {
    const tip = spout('kettle-30')
    this.from = at
    this.kettle.setPosition(Math.round(at.x - tip.x), Math.round(at.y - tip.y))
  }

  private stopPour(force = false) {
    if (!this.pouring || (this.kitchen.tapToPour && !force)) return
    this.pouring.stop()
    this.pouring = null
    this.flow.clear()
    stand(this.kettle.setFrame('kettle'), 'kettle')
    if (!this.kettle.getData('held')) this.kettle.setPosition(KETTLE.x, KETTLE.y)
    // Still in the hand and below the line means there is more to come.
    if (this.kettle.getData('held') && this.kitchen.bench.brew.water < WATER_LINE - 0.05) this.kitchen.changed()
    else this.settle()
  }

  /** That was all the water, so the leaves can steep. */
  private settle() {
    const { brew } = this.kitchen.bench
    if (this.pouring || !brew.tea || !brew.water || brew.time !== null) return
    this.kitchen.bench.releaseKettle()
    if (brew.time !== null) {
      this.rang = false
      this.bubbling = hum('steep')
    }
    this.kitchen.changed('water')
  }

  private lift() {
    const { bench, fx, scene } = this.kitchen
    const { tea, time } = bench.brew
    const quality = bench.lift()
    if (quality === null || !tea) return
    this.bubbling?.stop()
    this.bubbling = null
    this.busy = true
    this.kitchen.changed()
    this.label.setText(quality > 0.93 ? 'Just right' : (time ?? 0) < IDEAL_STEEP ? 'A little early' : 'A little strong')
    play('lift')
    const x = RING.x + this.offset()
    scene.tweens.add({ targets: this.filter, y: RING.y - 46, duration: 170, ease: 'Back.out', yoyo: true, hold: 260 })
    fx.spray(x, 286, TEA_TONES[tea].plain.ramp, 1.5, 12, { spread: 12, up: 10 })
    if (quality > 0.93) {
      play('ready')
      fx.show('flick', x, 280, { fps: 12 })
      void fx.banner('Perfect steep!', x, 250, 'teal', 620)
    }
    const generation = this.generation
    scene.time.delayedCall(720, () => {
      if (generation !== this.generation) return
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
    const text = brew.time !== null ? 'Lift it in the gold marks' : brew.water > 0 ? 'Pour to the line' : scoops
    this.label.setText(text)
    this.label.setY(brew.time !== null ? 396 : 380)
    this.plaque.setVisible(text !== '')
  }

  tick(seconds: number) {
    this.clock += seconds
    this.grounds.tick()
    this.goal.tick(seconds)
    this.glass.tick(seconds, this.pouring ? 0.55 : 0)
    const { bench, fx, gear } = this.kitchen
    const { brew } = bench
    if (this.pouring) {
      if (!bench.pourWater(seconds * 0.42 * gear.pourSpeed)) this.stopPour(true)
      else {
        this.pouring.rate(0.85 + brew.water * 0.5)
        this.flow.clear()
        stream(this.flow, this.from.x, this.from.y, RING.y - 2, 'blue', 4, 5, this.clock)
        stream(this.flow, RING.x, 280, this.glass.y - this.glass.fillHeight(brew.water * 0.92), TEA_TONES[brew.tea!].plain.ramp, TEA_TONES[brew.tea!].plain.tone + 1.4, 3, this.clock + 1)
        if ((this.puff -= seconds) < 0) {
          this.puff = 0.2
          fx.show('splash', RING.x + this.offset(), RING.y - 10, { fps: 20 })
        }
      }
    }
    if (brew.time !== null && !this.busy) {
      bench.steep(seconds)
      if (brew.time > IDEAL_STEEP + gear.steepPerfect) this.label.setText('Quick, it is getting strong')
      this.gauge.show(brew.time, this.clock)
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
    if (tone) this.glass.fill(brew.water * 0.92, tone.ramp, tone.tone + 2.4 * (1 - Math.min(1, steeped)) - Math.max(0, steeped - 1.15) * 2, 0)
    else this.glass.fill(0)
    if (brew.tea && brew.time === null) this.drawLine()
    else if (!this.pouring) this.flow.clear()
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
    if (step.do === 'water') return { kind: 'hold', x: KETTLE.x, y: KETTLE.y - 24, to: { x: RING.x + 30, y: RING.y - 10 } }
    if (step.do === 'lift' && !this.busy) return { kind: 'tap', x: RING.x, y: RING.y + 24 }
    return { kind: 'wait' }
  }
}
