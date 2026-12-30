import Phaser from 'phaser'
import { fingerAt } from '../scenes/stage'
import { hum, play, playNote } from '../audio/audio'
import { PULLS, type Step } from '../core/bench'
import { isTea, type Base, type Flavour, type Technique } from '../core/drinks'
import { Blend, BLEND, Pull, Shake, SHAKES, Whisk } from '../core/techniques'
import { stream } from '../render/fx'
import { FLAVOUR_TONES, mixTone, TEA_TONES } from '../render/look'
import { shade, tint } from '../render/palette'
import { hash } from '../render/pixels'
import { Glass } from '../render/pitcher'
import { Dial } from '../ui/dial'
import { trayTexture } from '../ui/skin'
import { ART, BASE_NAMES, carry, dress, FLAVOUR_NAMES, Goal, Grounds, LEDGE, mixName, pourer, shelfLabel, spout, stand, studs, tipFrom, TOOL_NAMES, tray, UPPER, upperShelf, wallShelf, type Gesture, type Kitchen, type Station } from './kitchen'

const JUG = { x: 376, y: 384 }
const SHORT: Partial<Record<Base, string>> = { thai: 'Thai', green: 'Jasmine', black: 'Black', tuki: 'Tuki' }
/** Where a finger lets go to put something in the jug. */
const INTO = { x: 378, y: 330 }
const TIN = { x: 302, y: 328 }
const TOOLS: Record<Technique, { x: number; y: number; frame: string }> = {
  none: { x: 456, y: 290, frame: 'stirrer' },
  shake: { x: 530, y: 292, frame: 'shaker' },
  blend: { x: 604, y: 308, frame: 'blender-idle' },
  pull: { x: 484, y: 384, frame: 'steel' },
  whisk: { x: 570, y: 384, frame: 'bowl' },
}
/** Where the hands work, and the panel that tells them what to aim for. */
const STAGE = { x: 392, y: 384 }
const PLAQUE = { x: 290, y: 206, width: 204, height: 47 }

/** A round dot in whole pixels. */
function pearl(g: Phaser.GameObjects.Graphics, x: number, y: number, colour: number, size: number) {
  g.fillStyle(colour).fillRect(x + 3, y, size - 6, size).fillRect(x + 1, y + 1, size - 2, size - 2).fillRect(x, y + 3, size, size - 6)
}

/** Station 2: a base, its flavours, condensed milk, and then the shop's favourite part: the pull. */
export class MixStation extends Phaser.GameObjects.Container implements Station {
  private shelf: Phaser.GameObjects.Container
  private show: Phaser.GameObjects.Container
  private bases = new Map<Base, { box: Phaser.GameObjects.Container; glass?: Glass; note: Phaser.GameObjects.BitmapText }>()
  private bottles = new Map<Flavour, Phaser.GameObjects.Image>()
  private tools = new Map<Technique, Phaser.GameObjects.Image>()
  private jug: Glass
  private grounds: Grounds
  private tin: Phaser.GameObjects.Image
  private flow: Phaser.GameObjects.Graphics
  private sweet: Phaser.GameObjects.Graphics
  private label: Phaser.GameObjects.BitmapText
  private pouring: ReturnType<typeof hum> | null = null
  private level = 0
  private clock = 0
  private goal: Goal
  /** Where condensed milk leaves the tin. */
  private from = { x: 0, y: 0 }
  /** True while tea is on its way into the jug. */
  private busy = false
  private cancelBase?: () => void
  private target = { x: JUG.x, y: 280 }
  private landing = JUG.x
  private force = 0
  private generation = 0
  private motor: ReturnType<typeof hum> | null = null
  private spoon: Phaser.GameObjects.Image | null = null

  reset() {
    this.cancelBase?.()
    this.generation++
    this.stopSweet(true)
    this.motor?.stop()
    this.motor = null
    if (this.spoon) {
      this.scene.tweens.killTweensOf(this.spoon)
      this.spoon.destroy()
      this.spoon = null
    }
    this.game = null
    this.smooth = false
    this.show.removeAll(true).setVisible(false)
    this.shelf.setVisible(true)
  }
  /** Set while a blend has the right texture. */
  smooth = false
  private game: { tick(seconds: number): void; gesture: Gesture } | null = null

  constructor(private kitchen: Kitchen) {
    const { scene, stock } = kitchen
    super(scene, 0, 0)
    this.shelf = scene.add.container()
    this.show = scene.add.container().setVisible(false)
    this.add([this.shelf, this.show])
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.shelf.add(o), o)

    const free = () => !this.game && !this.busy
    this.goal = new Goal(scene, this.shelf, () => ({ x: JUG.x, y: JUG.y - 56, half: 25, foot: JUG.y + 6 }))
    const { goal } = this
    // Syrups on the wall.
    // They have to stay clear of the order slip on the left and of the customer's picture on the right.
    const perRow = stock.flavours.length <= 5 ? Math.max(1, stock.flavours.length) : Math.ceil(stock.flavours.length / 2)
    const spacing = Math.min(76, Math.floor(320 / perRow))
    if (stock.flavours.length) {
      const rows = Math.ceil(stock.flavours.length / perRow)
      if (rows > 1) upperShelf(kitchen, this.shelf, 236, 320)
      stock.flavours.forEach((flavour, i) => {
        const row = Math.floor(i / perRow)
        const count = Math.min(perRow, stock.flavours.length - row * perRow)
        const x = 396 + Math.round((i % perRow - (count - 1) / 2) * spacing)
        const bottle = add(scene.add.image(x, rows === 1 || row > 0 ? LEDGE : UPPER + 2, 'props', `bottle-${flavour}`))
        stand(bottle, `bottle-${flavour}`)
        if (rows > 1) bottle.setScale(0.9)
        carry(kitchen, bottle, bottle, { free, goal, tip: { x: 0, y: -30 }, drop: () => this.addFlavour(flavour, bottle) }, 2)
        this.bottles.set(flavour, bottle)
        shelfLabel(this.shelf, bottle, FLAVOUR_NAMES[flavour], spacing - 2)
      })
    }

    if (!stock.flavours.length) wallShelf(kitchen, this.shelf, ['jar-thai', 'tin', 'bowl', 'jar-black', 'tin'], 250)

    // What goes in stands on the left, the work happens in the middle, and tools wait on the right.
    this.grounds = new Grounds(scene, this.shelf)
    const many = stock.bases.length > 3
    tray(kitchen, this.shelf, 'stone', 62, many ? 280 : 306, 82 + Math.min(3, stock.bases.length) * 65, many ? 408 : 356)
    tray(kitchen, this.shelf, 'slate', 276, 302, 424, 410)
    tray(kitchen, this.shelf, 'stone', 432, 278, 644, 408)

    // Room for tools and cartons that the shop does not have yet.
    const later: ['cloth' | 'plant' | 'fruit', number, number][] = []
    if (!stock.techniques.includes('blend')) later.push(['plant', 610, 316])
    if (!stock.techniques.includes('whisk')) later.push(['cloth', 584, 388])
    if (!many) later.push(['fruit', 100, 402])
    dress(kitchen, this.shelf, this.grounds, later)

    // Tea, milk and lemonade.
    stock.bases.forEach((base, i) => {
      const box = scene.add.container(100 + (i % 3) * 66, (stock.bases.length > 3 ? 302 : 330) + Math.floor(i / 3) * 78)
      const note = scene.add.bitmapText(0, isTea(base) ? 11 : 13, 'small', '').setOrigin(0.5, 0).setTint(tint('ink', 1))
      if (isTea(base)) {
        const glass = new Glass(scene, 0, 0, 'pitcher')
        box.add([glass, note])
        carry(kitchen, glass.glass, box, { free, goal, tip: tipFrom('pitcher', 'pitcher-60'), drop: (at) => this.addBase(base, at) })
        this.bases.set(base, { box, glass, note })
      } else {
        const carton = stand(scene.add.image(0, 0, 'props', `carton-${base}`), `carton-${base}`)
        if (many) carton.setScale(0.84)
        carry(kitchen, carton, box, { free, goal, tip: tipFrom(`carton-${base}`, `carton-${base}-60`), drop: (at) => this.addBase(base, at) })
        box.add([carton, note])
        this.bases.set(base, { box, note })
      }
      add(box)
      this.grounds.under(box, isTea(base) ? 44 : 36, 0, { box: !isTea(base) })
    })

    this.jug = add(new Glass(scene, JUG.x, JUG.y, 'pitcher').wake())
    this.grounds.under(this.jug, 44)
    this.flow = add(scene.add.graphics())
    this.sweet = add(scene.add.graphics())
    this.tin = add(stand(scene.add.image(TIN.x, TIN.y, 'props', 'tin'), 'tin'))
    this.grounds.under(this.tin, 32)
    add(scene.add.bitmapText(TIN.x, TIN.y + 9, 'small', 'Sweet').setOrigin(0.5, 0).setTint(tint('wall', 5)))
    carry(kitchen, this.tin, this.tin, { free, goal, tip: tipFrom('tin', 'tin-60'), pour: { start: () => (this.startSweet(), this.pouring !== null), stop: () => this.stopSweet(true), flows: () => this.pouring !== null, follow: (_, finger) => this.aim(finger) } }, 8)
    scene.input.on('pointerup', this.release, this)
    for (const technique of stock.techniques) {
      const { x, y, frame } = TOOLS[technique]
      const tool = add(stand(scene.add.image(x, y, 'props', frame), frame))
      this.grounds.under(tool, { none: 24, pull: 42, shake: 30, whisk: 26, blend: 62 }[technique])
      carry(kitchen, tool, tool, { free, goal, tip: { x: 0, y: -20 }, drop: () => this.start(technique) })
      add(scene.add.bitmapText(x, y + { none: 9, pull: 14, shake: 11, whisk: 10, blend: 18 }[technique], 'small', TOOL_NAMES[technique]).setOrigin(0.5, 0).setTint(tint('ink', 1)))
      this.tools.set(technique, tool)
      const tiers = kitchen.gear.tiers
      if (technique === 'pull') studs(this.shelf, x + 32, y - 6, tiers.balance ?? 0)
      if (technique === 'whisk' || technique === 'shake') studs(this.shelf, x + 30, y - 6, tiers.whisk ?? 0)
    }
    studs(this.shelf, 82, 248, kitchen.gear.tiers.jars ?? 0)
    if (kitchen.gear.helperBrews) add(scene.add.bitmapText(295, 222, 'small', 'Tea by Mika').setOrigin(0.5, 0).setTint(tint('teal', 0)))
    this.label = add(scene.add.bitmapText(350, 400, 'small', '').setOrigin(0.5, 0).setTint(tint('wall', 5)))
    this.refresh()
  }

  private release() {
    this.stopSweet()
  }

  destroy(fromScene?: boolean) {
    this.cancelBase?.()
    this.motor?.stop()
    this.pouring?.stop()
    this.kitchen.scene.input.off('pointerup', this.release, this)
    super.destroy(fromScene)
  }

  private offset() {
    return this.getWorldTransformMatrix().tx
  }

  private no(target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject) {
    play('tap', { pitch: 0.7 })
    if (target.getData('held') || this.scene.tweens.isTweening(target)) return
    const x = target.x
    this.scene.tweens.add({ targets: target, x: x + 2, duration: 45, yoyo: true, repeat: 1, onComplete: () => (target.x = x) })
  }

  private addBase(base: Base, at: typeof JUG | null = null) {
    const { bench, fx } = this.kitchen
    const { box } = this.bases.get(base)!
    if (this.game || this.pouring || this.busy) return
    if (isTea(base) && !bench.teas[base]?.left) {
      this.no(box)
      this.kitchen.go('brew')
      return
    }
    if (!bench.addBase(base)) return this.no(box)
    // The container swings over the jug, empties and comes back.
    const frame = isTea(base) ? 'pitcher-60' : (`carton-${base}-60` as const)
    const tip = spout(frame)
    const tone = TEA_TONES[base].plain
    const home = { x: box.x, y: box.y - (isTea(base) ? 32 : 26) }
    const start = at ?? home
    const flying = pourer(this.scene, frame, tone).setPosition(start.x, start.y).setAngle(60)
    this.shelf.add(flying)
    box.setVisible(false)
    this.level = 0
    this.busy = true
    this.aim(at ?? { x: JUG.x, y: 296 })
    this.from = { ...this.target }
    this.landing = this.from.x
    let tracking = !!at
    let sound: ReturnType<typeof hum> | undefined
    const clear = () => {
      this.cancelBase = undefined
      this.busy = false
      this.force = 0
      sound?.stop()
      this.flow.clear()
      flying.destroy()
      box.setVisible(true)
    }
    // A base is one measured serving. Dragging steers it until the finger lifts.
    const pour = this.scene.tweens.addCounter({
      from: 0, to: 1, duration: 1120,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1
        const finger = tracking && this.finger()
        if (finger) this.aim(finger)
        else tracking = false
        const returning = t > 0.8
        const lift = Phaser.Math.Easing.Sine.InOut(Math.min(1, t * 5, (1 - t) * 5))
        const origin = returning ? home : start
        flying.setPosition(
          Phaser.Math.Linear(origin.x, this.from.x - tip.x, lift),
          Phaser.Math.Linear(origin.y, this.from.y - tip.y, lift) - 24 * Math.sin(lift * Math.PI),
        ).setAngle(60 * (1 - lift))
        this.flow.clear()
        this.force = 0
        const progress = Phaser.Math.Clamp((t - 0.2) / 0.6, 0, 1)
        this.level = Phaser.Math.Easing.Sine.InOut(Math.max(0, (progress - 0.1) / 0.9))
        if (progress > 0 && progress < 1) {
          sound ??= hum('pour')
          sound.rate(0.8 + progress * 0.5)
          const width = Math.min(1, progress * 8, (1 - progress) * 8)
          const bottom = JUG.y - 1 - this.level * 34
          const end = Phaser.Math.Linear(this.from.y, bottom, Math.min(1, progress * 10))
          if (progress >= 0.1) this.force = width * 0.9
          stream(this.flow, this.from.x, this.from.y, end, tone.ramp, tone.tone, width * 6, this.clock, this.landing)
        } else if (sound) {
          sound.stop()
          sound = undefined
          fx.show('splash', this.landing + this.offset(), JUG.y - 38, { fps: 18 })
        }
      },
      onComplete: () => {
        clear()
        this.kitchen.changed('base')
      },
    })
    this.cancelBase = () => {
      pour.stop()
      clear()
    }
    this.refresh()
  }

  private addFlavour(flavour: Flavour, bottle: Phaser.GameObjects.Image) {
    const { bench, fx } = this.kitchen
    if (this.game || this.scene.tweens.isTweening(bottle)) return
    if (!bench.addFlavour(flavour)) return this.no(bottle)
    const from = { x: bottle.x, y: bottle.y }
    const tone = FLAVOUR_TONES[flavour]
    this.shelf.bringToTop(bottle)
    this.scene.tweens.chain({
      targets: bottle,
      tweens: [
        { x: JUG.x + 20, y: JUG.y - 66, duration: 150, ease: 'Quad.out' },
        {
          y: JUG.y - 62, duration: 80, yoyo: true, repeat: 1,
          onYoyo: () => {
            playNote('plop', bench.mix.flavours.length)
            this.jug.cloud(tone.ramp, tone.tone, 2.4)
            this.jug.shake(26)
            fx.spray(JUG.x + this.offset(), JUG.y - 50, tone.ramp, tone.tone, 7, { spread: 18, up: 30 })
          },
        },
        { ...from, duration: 150, ease: 'Quad.in', onComplete: () => this.kitchen.changed('flavour') },
      ],
    })
    this.refresh()
  }

  private startSweet() {
    const { bench } = this.kitchen
    if (this.game) return
    if (this.pouring) return
    if (bench.mixed) return this.no(this.tin)
    bench.startSweetening()
    this.pouring = hum('pour', 0.5)
    this.pouring.rate(0.6)
    this.shelf.bringToTop(this.tin)
    this.tin.setFrame('tin-60').setOrigin(0.5)
    this.aim({ x: JUG.x, y: 306 })
    this.from = { ...this.target }
    this.landing = this.from.x
    this.moveSpout(0)
  }

  private aim(at: typeof JUG) {
    this.target.x = Phaser.Math.Clamp(at.x, JUG.x - 17, JUG.x + 17)
    this.target.y = Phaser.Math.Clamp(at.y - 28, 246, 305)
  }

  private moveSpout(seconds: number) {
    const follow = 1 - Math.exp(-24 * seconds)
    this.from.x += (this.target.x - this.from.x) * follow
    this.from.y += (this.target.y - this.from.y) * follow
    this.landing += (this.from.x - this.landing) * (1 - Math.exp(-14 * seconds))
    if (this.pouring) {
      const tip = spout('tin-60')
      this.tin.setPosition(Math.round(this.from.x - tip.x), Math.round(this.from.y - tip.y))
    }
  }

  private stopSweet(force = false) {
    if (!this.pouring || (this.kitchen.tapToPour && !force)) return
    this.pouring.stop()
    this.pouring = null
    this.flow.clear()
    stand(this.tin.setFrame('tin'), 'tin')
    if (!this.tin.getData('held')) this.tin.setPosition(TIN.x, TIN.y)
    this.kitchen.changed('sweeten')
  }

  refresh() {
    const { bench } = this.kitchen
    for (const [base, { glass, note, box }] of this.bases) {
      if (!glass) {
        note.setText(BASE_NAMES[base])
        continue
      }
      const ready = isTea(base) ? bench.teas[base] : undefined
      const tone = TEA_TONES[base].plain
      glass.fill(ready ? (ready.left / this.kitchen.gear.servings) * 0.85 : 0, tone.ramp, tone.tone)
      // Empty pitchers keep their name so players can find the right tea to brew.
      note.setText(ready?.left ? `${SHORT[base]} x${ready.left}` : SHORT[base]!)
      box.setAlpha(1)
    }
    if (!this.busy) this.level = bench.mix.base ? 1 : 0
    this.label.setText(bench.mixed ? 'Ready to pour' : mixName(bench.mix))
    this.drawSweet()
  }

  /** Condensed milk settles on a dial with marks for none, half and signature. */
  private drawSweet() {
    const { mix, mixed } = this.kitchen.bench
    const g = this.sweet.clear()
    if (mixed) return
    const x = 322
    const y0 = 346
    const h = 48
    g.fillStyle(tint('stone', 4)).fillRect(x - 2, y0 - 1, 12, h + 2).fillRect(x - 1, y0 - 2, 10, h + 4)
    g.fillStyle(tint('ink', 1)).fillRect(x - 1, y0 - 1, 10, h + 2)
    g.fillStyle(tint('wall', 3)).fillRect(x, y0, 8, h)
    const level = Math.min(1.25, mix.sweet) / 1.25
    g.fillStyle(tint('cha', 3)).fillRect(x, Math.round(y0 + h * (1 - level)), 8, Math.round(h * level))
    g.fillStyle(tint('white', 3)).fillRect(x + 1, Math.round(y0 + h * (1 - level)), 2, Math.round(h * level))
    for (const [mark, size] of [[0, 4], [0.5, 6], [1, 9]] as const) {
      const y = Math.round(y0 + h * (1 - mark / 1.25)) - (mark === 0 ? 1 : 0)
      g.fillStyle(tint(mark === 1 ? 'red' : 'ink', mark === 1 ? 2 : 1)).fillRect(x + 9, y, size, 1).fillRect(x, y, 3, 1)
    }
  }

  tick(seconds: number) {
    this.clock += seconds
    this.grounds.tick()
    this.goal.tick(seconds)
    if (this.busy || this.pouring) this.moveSpout(seconds)
    if (this.shelf.visible) this.jug.tick(seconds, this.pouring ? 0.3 : this.force, this.landing - JUG.x)
    // A name stays off the glass while it is carried.
    for (const { box, note } of this.bases.values()) note.setVisible(!box.getData('held'))
    const { bench } = this.kitchen
    if (this.game) return this.game.tick(seconds)
    if (this.pouring) {
      bench.sweeten(seconds * 0.55)
      this.flow.clear()
      stream(this.flow, this.from.x, this.from.y, JUG.y - 30, 'white', 2.6, 4, this.clock * 0.4, this.landing)
      this.jug.cloud('white', 2.8, seconds * 9, this.landing - JUG.x)
      this.drawSweet()
    }
    const { mix } = bench
    const tone = mix.sweet > 0.15 || mix.flavours.length || !mix.base ? mixTone(mix) : TEA_TONES[mix.base].plain
    this.jug.fill(mix.base ? this.level * 0.62 + mix.sweet * 0.06 + mix.flavours.length * 0.03 : mix.flavours.length * 0.08, tone.ramp, tone.tone, 0, bench.mixed ? mix.quality * 0.7 : 0)
  }

  // Techniques ------------------------------------------------------------------------------------------------
  private start(technique: Technique) {
    const { bench, scene } = this.kitchen
    if (this.game || this.busy || this.spoon) return
    if (!bench.mix.base || bench.mixed) return this.no(this.tools.get(technique)!)
    play('place')
    if (technique === 'none') {
      const spoon = stand(scene.add.image(JUG.x - 4, JUG.y - 24, 'props', 'spoon'), 'spoon')
      this.spoon = spoon
      this.shelf.addAt(spoon, this.shelf.getIndex(this.jug))
      let beats = 0
      scene.tweens.add({ targets: spoon, x: JUG.x + 9, duration: 90, yoyo: true, repeat: 4, onRepeat: () => (playNote('whisk', beats++), this.jug.shake(30)), onComplete: () => (spoon.destroy(), this.spoon = null, this.finish('none', 1)) })
      return
    }
    this.shelf.setVisible(false)
    this.show.setVisible(true).removeAll(true)
    tray(this.kitchen, this.show, 'slate', STAGE.x - 110, 340, STAGE.x + 110, 414)
    this.game = { pull: () => this.pull(), shake: () => this.shake(), whisk: () => this.whisk(), blend: () => this.blend() }[technique]()
  }

  private finish(technique: Technique, quality: number) {
    const { bench, fx, scene } = this.kitchen
    this.game = null
    bench.finishMix(technique, quality)
    const x = STAGE.x + this.offset()
    if (technique !== 'none' && quality > 0.88) {
      play('ready')
      void fx.banner({ pull: 'Silky pull!', shake: 'On the beat!', whisk: 'Fine foam!', blend: 'So smooth!', none: '' }[technique], x, 230, 'red', 620)
    }
    const generation = this.generation
    scene.time.delayedCall(technique === 'none' ? 80 : 480, () => {
      if (generation !== this.generation) return
      this.show.removeAll(true)
      this.show.setVisible(false)
      this.shelf.setVisible(true)
      this.kitchen.changed('technique')
      this.kitchen.go('build')
    })
  }

  /** Where the finger is on this sheet, or null when nothing touches the screen. */
  private finger() {
    const p = this.kitchen.scene.input.activePointer
    const { x, y } = fingerAt(this.kitchen.scene, p)
    return p.isDown ? { x: x - this.offset(), y } : null
  }

  private dots(total: number, done: () => readonly number[]) {
    const g = this.scene.add.graphics()
    this.show.add(g)
    return () => {
      g.clear()
      for (let i = 0; i < total; i++) {
        const x = STAGE.x - total * 7 + i * 14 + 1
        const score = done()[i]
        // A row of pearls on the mat: hollow until earned, gold when it was just right.
        const [ramp, tone] = score === undefined ? (['stone', 0] as const) : score > 0.85 ? (['mango', 3] as const) : score > 0.55 ? (['cha', 3] as const) : (['stone', 2] as const)
        pearl(g, x, 400, tint(score === undefined ? 'stone' : 'ink', score === undefined ? 3 : 0), 12)
        pearl(g, x + 1, 401, tint(ramp, tone), 10)
        if (score !== undefined) g.fillStyle(tint(ramp, tone + 1.4)).fillRect(x + 3, 403, 3, 2)
      }
    }
  }

  private pull() {
    const { scene, bench, gear, fx } = this.kitchen
    const rule = new Pull(gear.wobble)
    const tone = mixTone({ ...bench.mix, technique: 'pull' })
    const back = scene.add.graphics()
    const lower = stand(scene.add.image(STAGE.x, STAGE.y, 'props', 'steel'), 'steel')
    const [rim, wide] = ART['steel']!.rim!
    const froth = scene.add.graphics()
    const ribbon = scene.add.graphics()
    const upper = scene.add.image(0, 0, 'props', 'steel-60')
    this.show.add([back, lower, froth, ribbon, upper])
    new Grounds(scene, this.show).under(lower, 42)
    const dots = this.dots(PULLS, () => rule.pulls)
    const tip = spout('steel-60')
    let grab: { y: number; height: number } | null = null
    let height = 0.12
    let sway = 0
    let last = 0
    let ending = false
    const low = 310
    const high = 146
    return {
      gesture: { kind: 'pull' as const, x: STAGE.x + 40, y: 250, size: 150 },
      tick: (seconds: number) => {
        const f = this.finger()
        // Track the clamped target, so dragging past a stop never costs travel on the way back.
        if (!f) grab = null
        else if (!grab) grab = { y: f.y, height }
        else {
          grab.height = Phaser.Math.Clamp(grab.height + (grab.y - f.y) / 150, 0, 1)
          grab.y = f.y
        }
        const wanted = grab?.height ?? (ending ? height : Math.max(0.12, height - seconds * 0.6))
        height += (wanted - height) * Math.min(1, seconds * 26)
        const event = ending ? null : rule.move(height, seconds)
        const speed = (height - last) / Math.max(0.001, seconds)
        last = height
        sway += (Phaser.Math.Clamp(speed * 3, -9, 9) - sway) * Math.min(1, seconds * 8)
        const mouth = { x: STAGE.x + 4 + Math.sin(this.clock * 24) * rule.wobble * 5, y: low + (high - low) * height }
        upper.setPosition(Math.round(mouth.x - tip.x), Math.round(mouth.y - tip.y))
        // A tuk-tuk headlight glow behind a tall pull.
        back.clear()
        if (height > 0.55 && !ending) for (let i = 0; i < 5; i++) back.fillStyle(tint('mango', 3)).fillRect(Math.round(STAGE.x - 70 + ((i * 47 + this.clock * 190) % 150)), Math.round(mouth.y + 20 + i * 22), 8 + i * 3, 1)
        ribbon.clear()
        this.drawRibbon(ribbon, mouth.x, mouth.y, STAGE.x, STAGE.y - rim! + 4, tone, sway, rule.wobble)
        const foam = rule.pulls.reduce((a, b) => a + b, 0) / PULLS
        froth.clear()
        // The tea rises towards the rim, and every good pull leaves more foam on it.
        const [across, y] = [wide! - 3, STAGE.y - rim! + 5 - Math.round(foam * 3)]
        for (let j = -Math.floor(across / 2); j <= across / 2 - 3; j++) {
          const half = Math.round(across * Math.sqrt(1 - ((j * 2) / across) ** 2))
          const white = foam * 1.25 > Math.abs(j * 2) / across + (hash(j, 3, 5) - 0.5) * 0.3 + 0.1
          froth.fillStyle(white ? tint('wall', j % 3 ? 5 : 4) : tint(tone.ramp, tone.tone + (j < -4 ? 0 : 0.8))).fillRect(STAGE.x - half, y + j, half * 2, 1)
        }
        dots()
        if (event?.kind === 'pulled') {
          playNote('pull', [0, 2, 3, 5][event.count - 1]!)
          const good = event.quality > 0.85
          fx.show(good ? 'flick' : 'splash', STAGE.x + this.offset(), STAGE.y - 64, { fps: 14 })
          fx.spray(STAGE.x + this.offset(), STAGE.y - 60, tone.ramp, tone.tone + 1, good ? 14 : 6, { spread: 60, up: 110 })
          if (good) fx.freeze(35)
          this.kitchen.changed()
          if (rule.done) {
            ending = true
            this.finish('pull', rule.quality)
          }
        } else if (event) {
          play('spill')
          fx.spray(STAGE.x + this.offset(), mouth.y + 40, tone.ramp, tone.tone, 16, { spread: 110, up: 60 })
        }
      },
    }
  }

  /** The tea between the pitchers: a brush stroke, thick at the top, that bends with the hand. */
  private drawRibbon(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, tone: ReturnType<typeof mixTone>, sway: number, wobble: number) {
    const length = Math.max(1, y1 - y0)
    for (let y = Math.round(y0); y < y1; y++) {
      const t = (y - y0) / length
      const bow = Math.sin(t * Math.PI) * sway + Math.sin(t * 9 - this.clock * 18) * wobble * 9 * t
      const x = x0 + (x1 - x0) * t * t + bow
      const w = 9 - 5 * t + Math.sin(y * 0.22 - this.clock * 22) * 0.9
      const left = Math.round(x - w / 2)
      g.fillStyle(tint(tone.ramp, tone.tone - 1)).fillRect(left, y, Math.round(w), 1)
      g.fillStyle(tint(tone.ramp, tone.tone)).fillRect(left + 1, y, Math.max(1, Math.round(w) - 2), 1)
      if (w > 4) g.fillStyle(tint(tone.ramp, tone.tone + 1.3)).fillRect(left + 1, y, 2, 1)
      if ((y + Math.floor(this.clock * 60)) % 17 < 5) g.fillStyle(tint('wall', 5)).fillRect(left + 2, y, 1, 1)
    }
  }

  private shake() {
    const { scene, gear, fx } = this.kitchen
    const rule = new Shake(gear.shakeEase)
    const shaker = scene.add.image(STAGE.x, 290, 'props', 'shaker-held')
    const shadow = scene.add.ellipse(STAGE.x, 368, 56, 10, tint('ink', 0), 0.42)
    this.show.add([shadow, shaker])
    let lean = 0
    const dots = this.dots(SHAKES, () => rule.beats)
    let at = 0
    let ending = false
    return {
      gesture: { kind: 'shake' as const, x: STAGE.x, y: 290, size: 70 },
      tick: (seconds: number) => {
        const f = this.finger()
        const wanted = f && !ending ? Phaser.Math.Clamp((f.x - STAGE.x) / 70, -1, 1) : 0
        const old = at
        at += (wanted - at) * (1 - Math.exp(-28 * seconds))
        const speed = (at - old) / Math.max(0.001, seconds)
        const tilt = at * 10 - Phaser.Math.Clamp(speed * 2, -24, 24)
        lean += (tilt - lean) * (1 - Math.exp(-16 * seconds))
        const lift = at * at * 16 + Math.min(5, Math.abs(speed) * 0.45)
        shaker.setPosition(Math.round(STAGE.x + at * 62), Math.round(290 - lift)).setAngle(lean)
        shadow.setX(shaker.x).setScale(1 - lift / 80).setAlpha(0.42 - lift / 140)
        dots()
        const beat = f && !ending ? rule.move(at, seconds) : null
        if (beat === null) return
        playNote('shake', rule.beats.length % 5)
        fx.show('streak', shaker.x + this.offset() + (at > 0 ? 40 : -40), 290, { fps: 22, flip: at < 0 })
        this.kitchen.changed()
        if (rule.done) {
          ending = true
          scene.tweens.add({ targets: shaker, x: STAGE.x, y: 290, angle: 0, duration: 300, ease: 'Back.out' })
          scene.tweens.add({ targets: shadow, x: STAGE.x, scale: 1, alpha: 0.42, duration: 300, ease: 'Back.out' })
          this.finish('shake', rule.quality)
        }
      },
    }
  }

  private whisk() {
    const { scene, bench, gear, fx } = this.kitchen
    const rule = new Whisk(gear.shakeEase)
    const tone = mixTone(bench.mix)
    const bowl = stand(scene.add.image(STAGE.x, STAGE.y, 'props', 'basin'), 'basin')
    const [rim, wide] = ART['basin']!.rim!
    const foam = scene.add.graphics()
    const whisk = stand(scene.add.image(STAGE.x, STAGE.y - rim! + 6, 'props', 'whisk'), 'whisk')
    this.show.add([bowl, foam, whisk])
    new Grounds(scene, this.show).under(bowl, 54)
    const centre = { x: STAGE.x, y: STAGE.y - rim! }
    const scores: number[] = []
    const dots = this.dots(7, () => scores)
    let ending = false
    let beat = 0
    return {
      gesture: { kind: 'whisk' as const, x: centre.x, y: centre.y, size: 40 },
      tick: (seconds: number) => {
        const f = this.finger()
        dots()
        const p = rule.progress
        foam.clear()
        // The near wall of the bowl hides the lowest rows of the drink.
        const across = wide! - 4
        const edge = (j: number) => Math.round(across * Math.min(Math.sqrt(1 - ((j * 2) / across) ** 2), 1.08 * Math.sqrt(Math.max(0, 1 - Math.max(0, (j / across + 0.29) * 1.85) ** 2))))
        for (let j = -Math.floor(across / 2); j < across * 0.24; j++) {
          const half = edge(j)
          foam.fillStyle(tint(tone.ramp, tone.tone + p * 0.8 + (j < -across * 0.38 ? -0.7 : 0))).fillRect(centre.x - half, centre.y + j, half * 2, 1)
        }
        for (let i = 0; i < 8 + p * 90; i++) {
          const a = i * 2.4 + this.clock * (0.4 + (f ? 0.8 : 0))
          const r = (0.12 + ((i * 7) % 23) / 26) * across
          const y = Math.round(centre.y + Math.sin(a) * r * 0.46)
          if (Math.abs(Math.cos(a) * r) + 3 < edge(y - centre.y)) foam.fillStyle(tint(tone.ramp, tone.tone + 1.4 + (i % 2) + p)).fillRect(Math.round(centre.x + Math.cos(a) * r), y, 2 + (i % 3), 1 + (i % 2))
        }
        if (ending) return
        if (!f) return rule.lift()
        const angle = Math.atan2((f.y - centre.y) * 1.6, f.x - centre.x)
        rule.move(angle, seconds)
        whisk.setPosition(Math.round(centre.x + Math.cos(angle) * 28), Math.round(centre.y + Math.sin(angle) * 9))
        if (Math.floor(rule.turned * 2) > beat) {
          beat = Math.floor(rule.turned * 2)
          playNote('whisk', beat % 5)
          fx.spray(whisk.x + this.offset(), centre.y, tone.ramp, tone.tone + 1, 4, { spread: 40, up: 60 })
          if (beat % 2 === 0) scores.push(rule.quality)
          this.kitchen.changed()
        }
        if (rule.done) {
          ending = true
          this.finish('whisk', rule.quality)
        }
      },
    }
  }

  private blend() {
    const { scene, bench, fx } = this.kitchen
    const rule = new Blend()
    this.smooth = false
    const tone = mixTone(bench.mix)
    const glass = new Glass(scene, STAGE.x, STAGE.y, 'blender')
    const last = 1.25
    const panel = scene.add.image(PLAQUE.x, PLAQUE.y, trayTexture(scene, PLAQUE.width, PLAQUE.height, 'slate')).setOrigin(0)
    // From chunks, through smooth, to melted.
    const dial = new Dial(scene, PLAQUE.x + 10, PLAQUE.y + 13, PLAQUE.width - 20, last, BLEND, 'blend-dial', (v) => (v < BLEND.from ? shade(v < BLEND.from / 2 ? 'blue' : 'teal', 3) : v <= BLEND.to ? shade('moss', 3) : shade('berry', 2)))
    const words = scene.add.bitmapText(STAGE.x, PLAQUE.y + 35, 'small', '').setOrigin(0.5, 0).setTint(tint('wall', 5))
    this.show.add([glass, panel, dial, words])
    new Grounds(scene, this.show).under(glass, 62)
    this.motor = null
    let ending = false
    return {
      gesture: { kind: 'hold' as const, x: STAGE.x, y: STAGE.y - 50 },
      tick: (seconds: number) => {
        const held = Boolean(this.finger()) && !ending
        if (held) {
          this.motor ??= hum('blend')
          this.motor.rate(0.8 + rule.time * 0.5)
          rule.hold(seconds)
          glass.setX(STAGE.x + (Math.floor(this.clock * 40) % 2 ? 1 : -1))
          if (Math.random() < 0.2) fx.spray(STAGE.x + this.offset(), 300, tone.ramp, tone.tone + 1, 2, { spread: 30, up: 80 })
        } else if (this.motor) {
          this.motor.stop()
          this.motor = null
          glass.setX(STAGE.x)
          rule.release()
        }
        glass.fill(0.6 + (held ? 0.05 : 0), tone.ramp, tone.tone, held ? Math.sin(this.clock * 30) * 5 : 0, rule.time * 0.8)
        this.smooth = rule.time > (BLEND.from + BLEND.to) / 2
        dial.show(Math.min(last, rule.time), this.clock)
        words.setText(held ? 'Let go inside the gold marks' : 'Hold to blend')
        if (rule.done && !ending) {
          ending = true
          this.motor?.stop()
          this.motor = null
          this.finish('blend', rule.quality)
        }
      },
    }
  }

  gesture(step: Step): Gesture {
    // Until the base has landed, carrying waits for a hold and a quick tap is ignored.
    if (this.busy) return { kind: 'wait' }
    if (this.game) return this.game.gesture
    if (step.do === 'base') {
      const { box } = this.bases.get(step.target)!
      return { kind: 'drag', x: box.x - 4, y: box.y - 28, to: INTO }
    }
    if (step.do === 'flavour') {
      const bottle = this.bottles.get(step.target)!
      return { kind: 'drag', x: bottle.x, y: bottle.y - 20, to: INTO }
    }
    if (step.do === 'sweeten') return { kind: 'hold', x: TIN.x, y: TIN.y - 20, to: INTO }
    if (step.do === 'technique') {
      const tool = this.tools.get(step.target)!
      return { kind: 'tap', x: tool.x, y: tool.y - 24 }
    }
    return { kind: 'wait' }
  }
}
