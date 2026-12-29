import Phaser from 'phaser'
import { loadShop, street } from '../game/assets'
import { file } from '../game/files'
import { session } from '../game/session'
import { canFillScreen, detectTablet, fillScreen } from '../platform/device'
import { bitTexture } from '../render/bits'
import type { CupLook } from '../render/cup'
import { CupView } from '../render/cupView'
import { Fx, stream } from '../render/fx'
import { tint } from '../render/palette'
import { hash } from '../render/pixels'
import { spouts } from '../render/stall.json'
import { Button } from '../ui/button'
import { label } from '../ui/kit'
import { chipTexture } from '../ui/skin'
import { StageScene } from './stage'

const FONTS = ['huge', 'big', 'small']
/** The drink is iced up to the first number, has tea up to the second, and milk up to the third. */
const [ICED, TEA, MILK] = [0.27, 0.76, 0.97]
const STAGES: [[number, string], ...[number, string][]] = [[0, 'Ice first...'], [ICED, 'Pulling the tea...'], [TEA, 'A little milk...']]
/** The least time the show takes, in milliseconds. */
const SHOW = 3400
const CUBES = 7

// Where things are in the picture of the stall.
const HER = { x: 412, y: 326 }
const GLASS = { x: 304, y: 363, height: 111 }
const BUCKET = { x: 620, y: 338 }
const KETTLE = { x: 478, y: 290 }
const FILTER = { x: 126, from: 289, to: 305 }
const SUN = { x: 392, y: 131, wide: 102, tall: 88, bulbs: 30 }
const CAT = { x: 206, y: 376 }
const WORDS = 409
/** One sweep of the cat's tail. */
const TAIL = [0, 0, 1, 2, 3, 3, 2, 1]

/** Loads everything while P'Nok pulls a giant Cha Yen. The level in the glass is the real progress. */
export class Splash extends StageScene {
  private cup!: CupView
  private her!: Phaser.GameObjects.Container
  private face!: Phaser.GameObjects.Image
  private hip!: Phaser.GameObjects.Image
  private arm!: Phaser.GameObjects.Image
  private cat!: Phaser.GameObjects.Image
  private cubes: Phaser.GameObjects.Image[] = []
  private glints!: Phaser.GameObjects.Graphics
  private pour!: Phaser.GameObjects.Graphics
  private words!: Phaser.GameObjects.Container
  private letters: Phaser.GameObjects.BitmapText[] = []
  private finger: Phaser.GameObjects.Image | null = null
  private fx: Fx | null = null
  private said = ''
  private wobble = 0
  private due = 0
  private drawn = ''
  private last = 0
  private shown = 0
  private target = 0
  private failed = false
  private opened = false
  private readyAt = 0
  private again?: Button

  constructor() {
    super('Splash')
  }

  preload() {
    // The text boxes use this one, so it should be ready before the first is shown.
    void document.fonts.load('20px "Shop Hand"').catch(() => {})
    // The window can change size while things load, which starts this screen again.
    if (this.textures.exists('title')) return
    for (const font of FONTS) if (!this.textures.exists(font)) this.load.image(font, file(`${font}.png`)).xml(font, file(`${font}.xml`))
    this.load.image('stall', file('stall.png'))
    this.load.atlas('title', file('title.png'), file('title.json'))
  }

  /** A new window size rebuilds the stall, but not before its pictures are here, nor on the way out. */
  protected override layout() {
    if (this.scene.settings.status === Phaser.Scenes.RUNNING && !this.opened) super.layout()
  }

  /** Phaser's own font loader shifts every letter by a pixel when it reads the same sheet twice. This may run any number of times. */
  private readFonts() {
    for (const font of FONTS) {
      if (this.cache.bitmapFont.exists(font)) continue
      const data = Phaser.GameObjects.BitmapText.ParseXMLBitmapFont(this.cache.xml.get(font), this.textures.getFrame(font))
      this.cache.bitmapFont.add(font, { data, texture: font, frame: null })
    }
  }

  create() {
    const { view } = this
    this.readFonts()
    this.fresh()
    this.fx = null
    this.finger = null
    this.opened = false
    this.shown = 0
    this.drawn = ''
    this.said = ''
    this.wobble = 0
    this.readyAt = 0
    this.last = performance.now()
    this.add.image(0, 0, 'stall').setOrigin(0)
    this.glints = this.add.graphics()
    // She stands behind the counter, so the counter is drawn again in front of her.
    const part = (name: string) => this.add.image(-88, -216, 'title', name).setOrigin(0)
    this.face = part('pnok-blink').setVisible(false)
    this.her = this.add.container(HER.x, HER.y, [part('pnok-body'), part('pnok-head'), this.face])
    this.add.image(0, 0, 'stall').setOrigin(0).setCrop(0, HER.y, 704, 448 - HER.y)
    this.add.image(HER.x - 88, HER.y - 216, 'title', 'pnok-arm-lean').setOrigin(0)
    this.cat = this.add.image(CAT.x - 30, CAT.y + 14, 'title', 'cat-0').setOrigin(0, 1)
    this.hip = this.add.image(HER.x - 88, HER.y - 216, 'title', 'pnok-arm-rest').setOrigin(0)
    this.arm = this.add.image(HER.x - 150, HER.y + 26, 'title', 'pull-0').setOrigin(0, 1).setVisible(false)
    this.pour = this.add.graphics()
    this.cup = new CupView(this, GLASS.x, GLASS.y, 'giant', this.fill(0))
    this.cubes = Array.from({ length: CUBES }, () => this.add.image(0, 0, bitTexture(this, 'ice')).setVisible(false))
    // Low screens have no room above her, but they are wide.
    const low = view.height < 385
    const logo = this.add.image(low ? view.left + 176 : view.cx, view.top + (low ? 50 : 52), 'title', 'logo')
    this.tweens.add({ targets: logo, y: { from: logo.y - 120, to: logo.y }, duration: 620, ease: 'Back.out' })
    this.words = this.add.container(view.cx, WORDS)
    this.say(STAGES[0][1])
    // Something to do while waiting: a tap shakes the glass and makes the cat blink.
    this.input.on('pointerdown', () => (this.wobble = 1))
    this.fetchEverything()
  }

  /** The sign on the front of the counter. Every letter is its own, so that they can dance. */
  private say(text: string, room = 0) {
    if (text === this.said) return
    this.said = text
    this.words.removeAll(true)
    const whole = label(this, 0, 0, text, { font: 'big' })
    const wide = Math.ceil(whole.width)
    const left = -Math.round((wide + room) / 2)
    const chip = Math.max(200, wide + room + 40)
    this.words.add(this.add.image(-Math.round(chip / 2), 0, chipTexture(this, chip)).setOrigin(0))
    this.letters = [...text].map((letter, i) => {
      whole.setText(text.slice(0, i))
      return this.add.bitmapText(left + (i ? Math.round(whole.width) : 0), 4, 'big', letter).setTint(tint('white', 3))
    })
    whole.destroy()
    this.words.add(this.letters)
    return left + wide
  }

  private fetchEverything() {
    this.failed = false
    this.load.off('progress').off('loaderror').off('complete')
    // A failed file counts as progress too, so only a complete delivery may fill the cup.
    this.load.on('progress', (value: number) => (this.target = Math.min(0.96, value)))
    this.load.on('loaderror', () => (this.failed = true))
    this.load.once('complete', () => (this.failed ? this.offerRetry() : (this.target = 1)))
    if (!this.textures.exists(street())) this.load.image(street(), file(`${street()}.png`))
    loadShop(this)
    this.load.start()
  }

  private offerRetry() {
    this.words.setVisible(false)
    this.again = new Button(this, this.view.cx - 130, WORDS - 10, 'Not all of it came. Try again', {
      width: 260,
      height: 36,
      onTap: () => {
        this.again?.destroy()
        this.words.setVisible(true)
        this.fetchEverything()
      },
    })
  }

  /** The level in the glass is the real progress: ice first, then tea, then milk. */
  private fill(level: number): CupLook {
    const part = (from: number, to: number) => Phaser.Math.Clamp((level - from) / (to - from), 0, 1)
    const tea = part(ICED, TEA) * 0.62
    const milk = part(TEA, MILK) * 0.24
    return {
      layers: [...(tea > 0.01 ? [{ ramp: 'cha' as const, tone: 2.4, amount: tea }] : []), ...(milk > 0.01 ? [{ ramp: 'cha' as const, tone: 4.6, amount: milk }] : [])],
      ice: Math.floor(part(0, ICED) * CUBES),
      slosh: (level > ICED && level < 1 ? 5 : 0) + this.wobble * 12,
      ...(this.readyAt ? { straw: 'red' as const } : {}),
    }
  }

  update(time: number) {
    // Real time: Phaser shortens its own on slow devices, and they are the ones that have waited longest.
    const now = performance.now()
    const delta = Math.min(400, now - this.last)
    this.last = now
    this.wobble = Math.max(0, this.wobble - delta / 700)
    this.cup.setX(GLASS.x + Math.round(Math.sin(time / 38) * this.wobble * 3))
    this.fx?.update(delta)
    if (this.shown < 1) {
      // Follows the real progress, with a pace that lets everyone see the drink being made.
      this.shown = Math.min(this.target, this.shown + delta / SHOW)
      if (!this.failed) this.say(STAGES.findLast(([from]) => this.shown >= from)![1])
      if (this.shown >= 1) void session.start().then(() => this.ready())
    }
    // Thirty times a second is plenty for a drink.
    this.due -= delta
    if (this.due > 0) return
    this.due = 33
    const look = this.fill(this.shown)
    const state = JSON.stringify(look)
    if (state !== this.drawn) {
      this.drawn = state
      this.cup.look = look
      this.cup.repaint()
    }
    const t = time / 1000
    this.glints.clear()
    this.pour.clear()
    this.stall(t)
    this.ice()
    this.pull(t)
    const waved = this.readyAt ? t - this.readyAt : 0
    this.letters.forEach((letter, i) => letter.setY(4 + (this.readyAt && Math.sin(waved * 5 - i * 0.45) > 0.72 ? -2 : 0)))
    this.finger?.setFrame(waved % 1.1 > 0.75 ? 'hand-1' : 'hand-0').setY(waved % 1.1 > 0.75 ? 1 : -2)
  }

  /** The small life of the stall: running glints, steam, drips and the cat. */
  private stall(t: number) {
    const g = this.glints
    for (let i = 0; i < SUN.bulbs; i++) {
      const a = (i / SUN.bulbs) * Math.PI * 2
      const lit = this.readyAt ? Math.floor(t * 5) % 2 === i % 2 : (i + Math.floor(t * 7)) % 3 === 0
      const [x, y] = [Math.round(SUN.x + Math.cos(a) * SUN.wide), Math.round(SUN.y + Math.sin(a) * SUN.tall)]
      if (lit) g.fillStyle(tint('mango', 4)).fillRect(x - 3, y - 2, 7, 5).fillRect(x - 2, y - 3, 5, 7)
      g.fillStyle(tint(lit ? 'white' : 'mango', lit ? 3 : 2)).fillRect(x - 1, y - 1, 3, 3)
    }
    // Steam leaves the kettle in small puffs that grow and then break up.
    for (let i = 0; i < 6; i++) {
      const age = (t * 0.5 + i / 6) % 1
      // A puff is round, and shrinks to nothing at the end.
      const size = Math.round(Math.sin(Math.min(1, age * 1.15) * Math.PI) * 4)
      const x = Math.round(KETTLE.x + age * 14 + Math.sin(age * 8 + i) * 3)
      const y = Math.round(KETTLE.y - age * 52)
      g.fillStyle(tint(age < 0.5 ? 'white' : 'teal', age < 0.5 ? 3 : 5))
      for (let r = -size; r <= size; r++) {
        const w = Math.round(Math.sqrt(size * size - r * r))
        if (w) g.fillRect(x - w, y + r, w * 2, 1)
      }
    }
    const drop = (t * 1.3) % 1
    if (drop < 0.5) g.fillStyle(tint('cha', 2)).fillRect(FILTER.x, Math.round(FILTER.from + (FILTER.to - FILTER.from) * (drop * 2) ** 2), 2, 3)
    const nap = this.wobble > 0.5 || t % 4.3 > 4.1
    this.cat.setFrame(`cat-${nap ? 4 : TAIL[Math.floor(t * 7) % TAIL.length]}`)
  }

  /** Every cube jumps out of the bucket in turn. */
  private ice() {
    const each = ICED / CUBES
    this.cubes.forEach((cube, i) => {
      // Three are in the air at once.
      const p = (this.shown - (i - 2) * each) / (each * 3)
      cube.setVisible(p > 0 && p < 1 && this.shown > 0)
      const end = { x: GLASS.x + ((i % 3) - 1) * 14, y: GLASS.y - 74 }
      cube.setPosition(Math.round(BUCKET.x + (end.x - BUCKET.x) * p), Math.round(BUCKET.y + (end.y - BUCKET.y) * p - Math.sin(p * Math.PI) * 96)).setAngle(Math.floor(p * 6) * 90)
    })
  }

  /** The show itself: the higher she pulls, the more froth, or so they say. */
  private pull(t: number) {
    const pouring = this.shown > ICED - 0.03 && this.shown < 1
    const high = pouring ? (1 - Math.cos((t * Math.PI) / 0.85)) / 2 : 0
    const at = Math.round(high * (spouts.length - 1))
    // She stands on her toes for the last bit, and breathes when she rests.
    const rise = pouring ? Math.round(high * 5) : Math.sin(t * 2.2) > 0 ? 1 : 0
    const cheer = this.readyAt ? Math.round(Math.abs(Math.sin((t - this.readyAt) * 5)) * Math.max(0, 5 - (t - this.readyAt) * 3)) : 0
    this.her.setY(HER.y - rise - cheer)
    this.hip.setVisible(!pouring && !this.readyAt).setY(HER.y - 216 - rise)
    this.arm.setVisible(pouring || this.readyAt > 0).setY(HER.y + 26 - rise - cheer)
    this.arm.setFrame(this.readyAt ? `wave-${Math.floor(t * 5) % 2}` : `pull-${at}`)
    const face = this.readyAt ? 'laugh' : t % 3.1 > 2.97 ? 'blink' : pouring && high > 0.55 ? 'happy' : null
    this.face.setVisible(face !== null)
    if (face) this.face.setFrame(`pnok-${face}`)
    if (!pouring || this.shown < ICED) return
    const [sx, sy] = spouts[at]!
    const x = HER.x + sx!
    const level = GLASS.y - 4 - (Phaser.Math.Clamp((this.shown - ICED) / (TEA - ICED), 0, 1) * 0.62 + Phaser.Math.Clamp((this.shown - TEA) / (MILK - TEA), 0, 1) * 0.24) * GLASS.height
    if (this.shown > MILK) return
    const tone = this.shown > TEA ? 5 : 2.6
    stream(this.pour, x, HER.y - sy! - rise, level, 'cha', tone, 8 - high * 2, t)
    // Drops jump up where it lands.
    for (let i = 0; i < 7; i++) {
      const age = (t * 2.6 + i / 7) % 1
      const way = (hash(i, Math.floor(t * 2.6 + i / 7)) - 0.5) * 46
      this.pour.fillStyle(tint('cha', tone + 1)).fillRect(Math.round(x + way * age), Math.round(level - Math.sin(age * Math.PI) * (8 + (i % 3) * 5)), 2, 2)
    }
  }

  private ready() {
    document.documentElement.dataset.scene = 'ready'
    this.readyAt = this.time.now / 1000
    this.wobble = 0.6
    const end = this.say('Tap anywhere to continue', 26)!
    this.finger = this.add.image(end + 10, 4, 'props', 'hand-0').setOrigin(0)
    this.words.add(this.finger)
    this.words.setScale(1).setY(WORDS + 44)
    this.tweens.add({ targets: this.words, y: WORDS, duration: 420, ease: 'Back.out', onUpdate: () => this.words.setY(Math.round(this.words.y)) })
    this.tweens.add({ targets: this.cup, y: GLASS.y - 9, duration: 130, yoyo: true, ease: 'Quad.out' })
    this.tweens.add({ targets: this.cat, y: this.cat.y - 10, duration: 140, yoyo: true, repeat: 1, ease: 'Quad.out' })
    this.fx = new Fx(this, this.add.container())
    this.fx.petals(this.view, 34)
    this.fx.show('burst', GLASS.x, GLASS.y - 112, { fps: 14 })
    this.input.once('pointerup', () => {
      this.opened = true
      // Android's browser bars take a fifth of the height, so the first tap hides them.
      if (detectTablet(navigator) === 'android' && canFillScreen()) void fillScreen()
      this.goTo(session.welcomed ? 'Title' : 'Welcome')
    })
  }
}
