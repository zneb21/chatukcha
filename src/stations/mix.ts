import Phaser from 'phaser'
import { hum, play, playNote } from '../audio/audio'
import { PULLS, type Step } from '../core/bench'
import { isTea, type Base, type Flavour, type Technique } from '../core/drinks'
import { Blend, BLEND, Pull, Shake, SHAKES, Whisk } from '../core/techniques'
import { stream } from '../render/fx'
import { FLAVOUR_TONES, mixTone, TEA_TONES } from '../render/look'
import { shade, tint } from '../render/palette'
import { Pixels } from '../render/pixels'
import { Glass } from '../render/pitcher'
import { upload } from '../render/texture'
import { anyTapStops, BASE_NAMES, Grounds, LEDGE, mixName, pourer, reach, spout, stand, TOOL_NAMES, tray, UPPER, upperShelf, wallShelf, type Gesture, type Kitchen, type Station } from './kitchen'

const JUG = { x: 376, y: 384 }
const SHORT: Partial<Record<Base, string>> = { thai: 'Thai', green: 'Jasmine', black: 'Black', tuki: 'Tuki' }
const TIN = { x: 300, y: 326 }
const TOOLS: Record<Technique, { x: number; y: number; frame: string }> = {
  pull: { x: 482, y: 396, frame: 'steel' },
  shake: { x: 524, y: 318, frame: 'shaker' },
  whisk: { x: 566, y: 398, frame: 'bowl' },
  blend: { x: 600, y: 330, frame: 'blender' },
  none: { x: 452, y: 306, frame: 'stirrer' },
}
const STAGE = { x: 392, y: 396 }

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

    // Syrups on the wall.
    const perRow = 15
    if (stock.flavours.length) {
      const rows = Math.ceil(stock.flavours.length / perRow)
      if (rows > 1) upperShelf(kitchen, this.shelf, 236, 254)
      stock.flavours.forEach((flavour, i) => {
        const row = Math.floor(i / perRow)
        const bottle = add(scene.add.image((rows > 1 ? 118 : 352 - ((stock.flavours.length - 1) * 33) / 2) + (i % perRow) * 33, rows === 1 || row > 0 ? LEDGE + 5 : UPPER + 8, 'props', `bottle-${flavour}`).setOrigin(0.5, 1))
        reach(bottle, { tap: () => this.addFlavour(flavour, bottle) }, 2)
        this.bottles.set(flavour, bottle)
      })
    }

    if (!stock.flavours.length) wallShelf(kitchen, this.shelf, ['jar-thai', 'tin', 'bowl', 'jar-black', 'tin'], 250)

    // What goes in stands on the left, the work happens in the middle, and tools wait on the right.
    this.grounds = new Grounds(scene, this.shelf)
    const many = stock.bases.length > 3
    tray(kitchen, this.shelf, 'stone', 62, many ? 290 : 306, 104 + Math.min(3, stock.bases.length) * 58, many ? 408 : 346)
    tray(kitchen, this.shelf, 'slate', 276, 302, 424, 410)
    tray(kitchen, this.shelf, 'stone', 434, 296, 640, 410)

    // Tea, milk and lemonade.
    stock.bases.forEach((base, i) => {
      const box = scene.add.container(100 + (i % 3) * 66, (stock.bases.length > 3 ? 314 : 330) + Math.floor(i / 3) * 80)
      const note = scene.add.bitmapText(0, 11, 'small', '').setOrigin(0.5, 0).setTint(tint('ink', 1))
      if (isTea(base)) {
        const glass = new Glass(scene, 0, 0, 'pitcher')
        box.add([glass, note])
        reach(glass.glass, { tap: () => this.addBase(base) })
        this.bases.set(base, { box, glass, note })
      } else {
        const carton = stand(scene.add.image(0, 0, 'props', `carton-${base}`), `carton-${base}`)
        reach(carton, { tap: () => this.addBase(base) })
        box.add([carton, note])
        this.bases.set(base, { box, note })
      }
      add(box)
      this.grounds.under(box, isTea(base) ? 44 : 36, 0, { box: !isTea(base) })
    })

    this.jug = add(new Glass(scene, JUG.x, JUG.y, 'pitcher'))
    this.grounds.under(this.jug, 44)
    this.flow = add(scene.add.graphics())
    this.sweet = add(scene.add.graphics())
    this.tin = add(scene.add.image(TIN.x, TIN.y, 'props', 'tin').setOrigin(0.5, 1))
    this.grounds.under(this.tin, 28, -1, { depth: 9, dy: -3 })
    reach(this.tin, { down: () => this.startSweet(), up: () => this.stopSweet() }, 8)
    scene.input.on('pointerup', this.release, this)
    for (const technique of stock.techniques) {
      const { x, y, frame } = TOOLS[technique]
      const tool = technique === 'none' ? scene.add.image(x, y, this.spoon()) : scene.add.image(x, y, 'props', frame)
      add(tool.setOrigin(0.5, 1))
      this.grounds.under(tool, { none: 12, pull: 44, shake: 26, whisk: 40, blend: 56 }[technique], technique === 'pull' ? -5 : technique === 'blend' ? -4 : 0, { depth: 10, dy: -4 })
      reach(tool, { tap: () => this.start(technique) })
      add(scene.add.bitmapText(x, y + 2, 'small', TOOL_NAMES[technique]).setOrigin(0.5, 0).setTint(tint('ink', 1)))
      this.tools.set(technique, tool)
    }
    this.label = add(scene.add.bitmapText(350, 400, 'small', '').setOrigin(0.5, 0).setTint(tint('wall', 5)))
    this.refresh()
  }

  private release() {
    this.stopSweet()
  }

  destroy(fromScene?: boolean) {
    this.pouring?.stop()
    this.kitchen.scene.input.off('pointerup', this.release, this)
    super.destroy(fromScene)
  }

  private offset() {
    return this.getWorldTransformMatrix().tx
  }

  private spoon() {
    const p = new Pixels(30, 56)
    for (let y = 2; y < 40; y++) for (let x = 13; x < 17; x++) p.set(x, y, shade('stone', x === 13 ? 4 : x === 16 ? 1 : 3))
    for (let y = 36; y < 54; y++) {
      const half = 7 * Math.sqrt(Math.max(0, 1 - ((y - 45) / 9) ** 2))
      p.row(15 - half, 14 + half, y, shade('stone', 2))
      p.row(15 - half + 1, 14, y, shade('stone', 3.4))
    }
    return upload(this.scene, 'spoon', p)
  }

  private no(target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject) {
    play('tap', { pitch: 0.7 })
    const x = target.x
    this.scene.tweens.add({ targets: target, x: x + 2, duration: 45, yoyo: true, repeat: 1, onComplete: () => (target.x = x) })
  }

  private addBase(base: Base) {
    const { bench, fx } = this.kitchen
    const { box } = this.bases.get(base)!
    if (this.game || this.pouring) return
    if (isTea(base) && !bench.teas[base]?.left) {
      this.no(box)
      this.kitchen.go('brew')
      return
    }
    if (!bench.addBase(base)) return this.no(box)
    // The container swings over the jug, empties and comes back.
    const kind = isTea(base) ? 'pitcher' : 'carton'
    const tip = spout(kind, 60)
    const from = { x: box.x, y: box.y }
    const flying = pourer(this.scene, isTea(base) ? 'pitcher-60' : `carton-${base}-60`, TEA_TONES[base].plain).setPosition(Math.round(JUG.x - tip.x), 300 - Math.round(tip.y))
    this.shelf.add(flying)
    box.setVisible(false)
    const sound = hum('pour')
    const tone = TEA_TONES[base].plain
    this.level = 0
    this.scene.tweens.addCounter({
      from: 0, to: 1, duration: 480,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1
        this.level = t
        sound.rate(0.8 + t * 0.5)
        this.flow.clear()
        stream(this.flow, JUG.x, 300, JUG.y - 6 - t * 26, tone.ramp, tone.tone, 6, this.clock)
      },
      onComplete: () => {
        sound.stop()
        this.flow.clear()
        flying.destroy()
        box.setVisible(true).setPosition(from.x, from.y)
        fx.show('splash', JUG.x + this.offset(), JUG.y - 38, { fps: 18 })
        this.kitchen.changed('base')
      },
    })
    this.refresh()
  }

  private addFlavour(flavour: Flavour, bottle: Phaser.GameObjects.Image) {
    const { bench, fx } = this.kitchen
    if (this.game || !bench.addFlavour(flavour)) return this.no(bottle)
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
    if (this.pouring) return this.stopSweet(true)
    if (bench.mixed) return this.no(this.tin)
    bench.startSweetening()
    this.pouring = hum('pour', 0.5)
    anyTapStops(this.kitchen, () => this.pouring, () => this.stopSweet(true))
    this.pouring.rate(0.6)
    const tip = spout('tin', 60)
    this.shelf.bringToTop(this.tin)
    this.tin.setFrame('tin-60').setOrigin(0.5).setPosition(Math.round(JUG.x + 8 - tip.x), Math.round(318 - tip.y))
  }

  private stopSweet(force = false) {
    if (!this.pouring || (this.kitchen.tapToPour && !force)) return
    this.pouring.stop()
    this.pouring = null
    this.flow.clear()
    this.tin.setFrame('tin').setOrigin(0.5, 1).setPosition(TIN.x, TIN.y)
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
      // An empty pitcher needs no label. One with tea in it says which.
      note.setText(ready?.left ? `${SHORT[base]} x${ready.left}` : '')
      box.setAlpha(1)
    }
    this.level = bench.mix.base ? 1 : 0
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
    const { bench } = this.kitchen
    if (this.game) return this.game.tick(seconds)
    if (this.pouring) {
      bench.sweeten(seconds * 0.55)
      this.flow.clear()
      stream(this.flow, JUG.x + 8, 318, JUG.y - 30, 'white', 2.6, 4, this.clock * 0.4)
      this.drawSweet()
    }
    const { mix } = bench
    const tone = mix.sweet > 0.15 || mix.flavours.length || !mix.base ? mixTone(mix) : TEA_TONES[mix.base].plain
    this.jug.fill(mix.base ? this.level * 0.62 + mix.sweet * 0.06 + mix.flavours.length * 0.03 : mix.flavours.length * 0.08, tone.ramp, tone.tone, this.pouring ? Math.sin(this.clock * 12) : 0, bench.mixed ? mix.quality * 0.7 : 0)
  }

  // Techniques ------------------------------------------------------------------------------------------------
  private start(technique: Technique) {
    const { bench, scene } = this.kitchen
    if (this.game) return
    if (!bench.mix.base || bench.mixed) return this.no(this.tools.get(technique)!)
    play('place')
    if (technique === 'none') {
      const spoon = scene.add.image(JUG.x, JUG.y - 14, this.spoon()).setOrigin(0.5, 1)
      this.shelf.addAt(spoon, this.shelf.getIndex(this.jug))
      let beats = 0
      scene.tweens.add({ targets: spoon, x: JUG.x + 9, duration: 90, yoyo: true, repeat: 4, onRepeat: () => playNote('whisk', beats++), onComplete: () => (spoon.destroy(), this.finish('none', 1)) })
      return
    }
    this.shelf.setVisible(false)
    this.show.setVisible(true).removeAll(true)
    tray(this.kitchen, this.show, 'slate', STAGE.x - 110, 330, STAGE.x + 110, 408)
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
    scene.time.delayedCall(technique === 'none' ? 80 : 480, () => {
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
    return p.isDown ? { x: p.worldX - this.offset(), y: p.worldY } : null
  }

  private dots(total: number, done: () => readonly number[]) {
    const g = this.scene.add.graphics()
    this.show.add(g)
    return () => {
      g.clear()
      for (let i = 0; i < total; i++) {
        const x = STAGE.x - (total * 12) / 2 + i * 12
        const score = done()[i]
        g.fillStyle(tint('ink', 1)).fillRect(x, 106, 10, 10)
        g.fillStyle(score === undefined ? tint('wall', 2) : score > 0.85 ? tint('mango', 3) : score > 0.55 ? tint('cha', 3) : tint('stone', 2)).fillRect(x + 1, 107, 8, 8)
        if (score !== undefined && score > 0.85) g.fillStyle(tint('mango', 4)).fillRect(x + 2, 108, 3, 3)
      }
    }
  }

  private pull() {
    const { scene, bench, gear, fx } = this.kitchen
    const rule = new Pull(gear.wobble)
    const tone = mixTone({ ...bench.mix, technique: 'pull' })
    const back = scene.add.graphics()
    const lower = scene.add.image(STAGE.x, STAGE.y, 'props', 'steel').setOrigin(0.5, 1)
    const froth = scene.add.graphics()
    const ribbon = scene.add.graphics()
    const upper = scene.add.image(0, 0, 'props', 'steel-60')
    this.show.add([back, lower, froth, ribbon, upper])
    const dots = this.dots(PULLS, () => rule.pulls)
    const tip = spout('steel', 60)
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
        if (!f) grab = null
        else grab ??= { y: f.y, height }
        const wanted = f && grab ? Phaser.Math.Clamp(grab.height + (grab.y - f.y) / 150, 0, 1) : ending ? height : Math.max(0.12, height - seconds * 0.6)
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
        this.drawRibbon(ribbon, mouth.x, mouth.y, STAGE.x - 3, STAGE.y - 54, tone, sway, rule.wobble)
        const foam = rule.pulls.reduce((a, b) => a + b, 0) / PULLS
        froth.clear()
        for (let i = 0; i < 6 * foam; i++) {
          const half = Math.round(22 - i * i * 0.5)
          froth.fillStyle(tint('wall', i % 2 ? 5 : 4)).fillRect(STAGE.x - 8 - half, STAGE.y - 58 - i, half * 2, 1)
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
    const shaker = scene.add.image(STAGE.x, 290, 'props', 'shaker')
    this.show.add(shaker)
    const dots = this.dots(SHAKES, () => rule.beats)
    let at = 0
    let ending = false
    return {
      gesture: { kind: 'shake' as const, x: STAGE.x, y: 290, size: 70 },
      tick: (seconds: number) => {
        const f = this.finger()
        const wanted = f && !ending ? Phaser.Math.Clamp((f.x - STAGE.x) / 70, -1, 1) : 0
        const old = at
        at += (wanted - at) * Math.min(1, seconds * 24)
        const speed = (at - old) / Math.max(0.001, seconds)
        shaker.setPosition(Math.round(STAGE.x + at * 62), Math.round(290 - Math.abs(at) * 14)).setFrame(speed > 1.6 ? 'shaker+25' : speed < -1.6 ? 'shaker-25' : 'shaker')
        dots()
        const beat = f && !ending ? rule.move(at, seconds) : null
        if (beat === null) return
        playNote('shake', rule.beats.length % 5)
        fx.show('streak', shaker.x + this.offset() + (at > 0 ? 40 : -40), 290, { fps: 22, flip: at < 0 })
        this.kitchen.changed()
        if (rule.done) {
          ending = true
          this.finish('shake', rule.quality)
        }
      },
    }
  }

  private whisk() {
    const { scene, bench, gear, fx } = this.kitchen
    const rule = new Whisk(gear.shakeEase)
    const tone = mixTone(bench.mix)
    const bowl = scene.add.image(STAGE.x, STAGE.y, 'props', 'bowl').setOrigin(0.5, 1)
    const foam = scene.add.graphics()
    const whisk = scene.add.image(STAGE.x, 330, 'props', 'whisk').setOrigin(0.5, 0.9)
    this.show.add([bowl, foam, whisk])
    const centre = { x: STAGE.x, y: 361 }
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
        for (let i = 0; i < p * 46; i++) {
          const a = i * 2.4 + this.clock * 0.6
          const r = 3 + (i % 9) * 3
          foam.fillStyle(tint(tone.ramp, tone.tone + 1.4 + (i % 2))).fillRect(Math.round(centre.x + Math.cos(a) * r), Math.round(centre.y + Math.sin(a) * r * 0.24), 3, 1)
        }
        if (ending) return
        if (!f) return rule.lift()
        const angle = Math.atan2((f.y - centre.y) * 1.6, f.x - centre.x)
        rule.move(angle, seconds)
        whisk.setPosition(Math.round(centre.x + Math.cos(angle) * 20), Math.round(centre.y + 4 + Math.sin(angle) * 5))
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
    const dial = scene.add.graphics()
    this.show.add([glass, dial])
    let motor: ReturnType<typeof hum> | null = null
    let ending = false
    return {
      gesture: { kind: 'hold' as const, x: STAGE.x, y: 330 },
      tick: (seconds: number) => {
        const held = Boolean(this.finger()) && !ending
        if (held) {
          motor ??= hum('blend')
          motor.rate(0.8 + rule.time * 0.5)
          rule.hold(seconds)
          glass.setX(STAGE.x + (Math.floor(this.clock * 40) % 2 ? 1 : -1))
          if (Math.random() < 0.2) fx.spray(STAGE.x + this.offset(), 300, tone.ramp, tone.tone + 1, 2, { spread: 30, up: 80 })
        } else if (motor) {
          motor.stop()
          motor = null
          glass.setX(STAGE.x)
          rule.release()
        }
        glass.fill(0.6 + (held ? 0.05 : 0), tone.ramp, tone.tone, held ? Math.sin(this.clock * 30) * 5 : 0, rule.time * 0.8)
        this.smooth = rule.time > (BLEND.from + BLEND.to) / 2
        const x = 300
        const w = 184
        dial.clear().fillStyle(tint('ink', 1)).fillRect(x - 1, 239, w + 2, 12)
        dial.fillStyle(tint('wall', 3)).fillRect(x, 240, w, 10)
        const part = (v: number) => Math.round((v / 1.25) * w)
        dial.fillStyle(tint('mango', 3)).fillRect(x + part(BLEND.from), 238, part(BLEND.to) - part(BLEND.from), 14)
        dial.fillStyle(tint('teal', 2)).fillRect(x, 243, part(Math.min(1.25, rule.time)), 4)
        if (rule.done && !ending) {
          ending = true
          motor?.stop()
          motor = null
          this.finish('blend', rule.quality)
        }
      },
    }
  }

  gesture(step: Step): Gesture {
    if (this.game) return this.game.gesture
    if (step.do === 'base') {
      const { box } = this.bases.get(step.target)!
      return { kind: 'tap', x: box.x - 4, y: box.y - 28 }
    }
    if (step.do === 'flavour') {
      const bottle = this.bottles.get(step.target)!
      return { kind: 'tap', x: bottle.x, y: bottle.y - 20 }
    }
    if (step.do === 'sweeten') return { kind: 'hold', x: TIN.x, y: TIN.y - 20 }
    if (step.do === 'technique') {
      const tool = this.tools.get(step.target)!
      return { kind: 'tap', x: tool.x, y: tool.y - 24 }
    }
    return { kind: 'wait' }
  }
}
