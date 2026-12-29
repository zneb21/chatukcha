import Phaser from 'phaser'
import { loadShop, street } from '../game/assets'
import { file } from '../game/files'
import { session } from '../game/session'
import { canFillScreen, detectTablet, fillScreen } from '../platform/device'
import { bitTexture, type Bit } from '../render/bits'
import type { CupLook } from '../render/cup'
import { CupView } from '../render/cupView'
import { stream } from '../render/fx'
import { tint } from '../render/palette'
import { hash } from '../render/pixels'
import { Button } from '../ui/button'
import { label } from '../ui/kit'
import { buttonTexture, groundTexture } from '../ui/skin'
import { StageScene } from './stage'

const FONTS = ['huge', 'big', 'small']
/** What the glass shows from each point on. */
const STAGES: [[number, string], ...[number, string][]] = [[0, 'Ice first...'], [0.2, 'Pulling the tea...'], [0.74, 'A little milk...']]
/** Where the glass stands, and where the words are below it. */
const BASE = 376
const WORDS = 407
/** What floats around the glass: how far from the middle, and how far down the screen. */
const BITS: [Bit, number, number][] = [
  ['orange', -228, 0.42], ['ice', -150, 0.6], ['leaf', -118, 0.36], ['pearl', -196, 0.7], ['leaf', -262, 0.66],
  ['ice', 214, 0.4], ['orange', 156, 0.63], ['pearl', 122, 0.42], ['leaf', 250, 0.68], ['pearl', 268, 0.52],
]

/** Loads everything while a Cha Yen is made in a giant glass. The level in the glass is the real progress. */
export class Splash extends StageScene {
  private cup!: CupView
  private rays!: Phaser.GameObjects.Graphics
  private pour!: Phaser.GameObjects.Graphics
  private bits: Phaser.GameObjects.Image[] = []
  private hint!: Phaser.GameObjects.BitmapText
  private open: Phaser.GameObjects.Container | null = null
  private wobble = 0
  private due = 0
  private drawn = ''
  private last = 0
  private shown = 0
  private target = 0
  private failed = false
  private opened = false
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
    this.load.atlas('title', file('title.png'), file('title.json'))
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
    this.open = null
    this.shown = 0
    this.drawn = ''
    this.wobble = 0
    this.last = performance.now()
    this.rays = this.add.graphics()
    this.bits = BITS.map(([kind, x, y]) => this.add.image(view.cx + x, view.top + y * view.height, bitTexture(this, kind)))
    // The table: a pale top with the shop's orange edge.
    const table = view.bottom - 100
    this.add.rectangle(view.left, table, view.width, 100, tint('wall', 5)).setOrigin(0)
    this.add.rectangle(view.left, table, view.width, 2, tint('white', 3)).setOrigin(0)
    this.add.rectangle(view.left, view.bottom - 12, view.width, 12, tint('mango', 2)).setOrigin(0)
    this.add.rectangle(view.left, view.bottom - 12, view.width, 2, tint('mango', 1)).setOrigin(0)
    const specks = this.add.graphics()
    for (let i = 0; i < 90; i++) {
      const ramp = (['mango', 'moss', 'stone', 'cha'] as const)[i % 4]!
      specks.fillStyle(tint(ramp, 3)).fillRect(Math.round(view.left + hash(i, 1) * view.width), Math.round(table + 5 + hash(i, 2) * 80), 1 + (i % 3 === 0 ? 1 : 0), 1)
    }
    this.add.image(view.cx + 7, BASE - 11, groundTexture(this, 118, 40, false)).setOrigin(0.5, 0.5)
    this.pour = this.add.graphics()
    this.cup = new CupView(this, view.cx, BASE, 'giant', this.fill(0))
    this.add.image(view.cx, view.top + 54, 'title', 'logo')
    this.hint = label(this, view.cx, WORDS, STAGES[0][1], { font: 'big', align: 0.5 })
    // Something to do while waiting: the glass can be nudged.
    this.input.on('pointerdown', () => (this.wobble = 1))
    this.fetchEverything()
  }

  private say(text: string) {
    if (this.hint.text !== text) this.hint.setText(text).setX(Math.round(this.view.cx - this.hint.width / 2))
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
    this.hint.setVisible(false)
    this.again = new Button(this, this.view.cx - 130, WORDS - 8, 'Not all of it came. Try again', {
      width: 260,
      height: 36,
      onTap: () => {
        this.again?.destroy()
        this.hint.setVisible(true)
        this.fetchEverything()
      },
    })
  }

  /** The level in the glass is the real progress: ice first, then tea, then milk. */
  private fill(level: number, straw?: boolean): CupLook {
    const part = (from: number, to: number) => Phaser.Math.Clamp((level - from) / (to - from), 0, 1)
    const tea = part(0.2, 0.74) * 0.62
    const milk = part(0.74, 0.97) * 0.24
    return {
      layers: [...(tea > 0.01 ? [{ ramp: 'cha' as const, tone: 2.4, amount: tea }] : []), ...(milk > 0.01 ? [{ ramp: 'cha' as const, tone: 4.6, amount: milk }] : [])],
      ice: Math.round(part(0, 0.2) * 7),
      slosh: (level > 0.2 && level < 1 ? 5 : 0) + this.wobble * 12,
      ...(straw ? { straw: 'red' as const } : {}),
    }
  }

  update(time: number) {
    // Real time: Phaser shortens its own on slow devices, and they are the ones that have waited longest.
    const now = performance.now()
    const delta = Math.min(400, now - this.last)
    this.last = now
    this.scenery(time)
    if (this.opened) return
    this.wobble = Math.max(0, this.wobble - delta / 700)
    this.cup.setX(this.view.cx + Math.round(Math.sin(time / 38) * this.wobble * 4))
    if (this.open) this.open.setY(WORDS - 8 + (Math.sin(time / 260) > 0.3 ? -2 : 0))
    if (this.shown < 1) {
      // Follows the real progress, with a pace that lets everyone see the drink being made.
      this.shown = Math.min(this.target, this.shown + delta / 2400)
      if (!this.failed) this.say(STAGES.findLast(([from]) => this.shown >= from)![1])
      if (this.shown >= 1) void session.start().then(() => this.ready())
    }
    // Thirty times a second is plenty for a drink.
    this.due -= delta
    if (this.due > 0) return
    this.due = 33
    const look = this.fill(this.shown, this.open !== null)
    const state = JSON.stringify(look)
    if (state !== this.drawn) {
      this.drawn = state
      this.cup.look = look
      this.cup.repaint()
    }
    this.pour.clear()
    const { view, shown } = this
    if (shown > 0.18 && shown < 0.98 && shown < this.target) {
      const depth = BASE - 6 - Phaser.Math.Clamp((shown - 0.2) / 0.77, 0, 1) * 125
      stream(this.pour, view.cx + 3, view.top + 56, depth, 'cha', shown > 0.74 ? 5 : 2.4, 7, time / 1000)
    }
  }

  /** Slow rays behind the glass, and good things floating in them. */
  private scenery(time: number) {
    const { view, rays } = this
    const [cx, cy] = [view.cx, BASE - 90]
    const turn = Math.floor(time / 90) * 0.006
    rays.clear().fillStyle(tint('teal', 2)).fillRect(view.left, view.top, view.width, view.height).fillStyle(tint('teal', 3))
    const step = Math.PI / 12
    for (let i = 0; i < 12; i++) {
      const at = turn + i * step * 2
      rays.fillTriangle(cx, cy, cx + Math.cos(at) * 520, cy + Math.sin(at) * 520, cx + Math.cos(at + step) * 520, cy + Math.sin(at + step) * 520)
    }
    this.bits.forEach((bit, i) => bit.setY(Math.round(view.top + BITS[i]![2] * view.height + Math.sin(time / 700 + i * 1.7) * 5)))
  }

  private ready() {
    document.documentElement.dataset.scene = 'ready'
    this.wobble = 1
    this.hint.setVisible(false)
    const text = this.add.bitmapText(0, 0, 'big', 'Tap to open').setTint(tint('ink', 1))
    const wide = Math.ceil(text.width) + 48
    text.setPosition(24, 9)
    this.open = this.add.container(this.view.cx - Math.round(wide / 2), WORDS - 8, [this.add.image(0, 0, buttonTexture(this, wide, 36, 'mango', 'idle')).setOrigin(0), text])
    this.input.once('pointerup', () => {
      this.opened = true
      // Android's browser bars take a fifth of the height, so the first tap hides them.
      if (detectTablet(navigator) === 'android' && canFillScreen()) void fillScreen()
      this.scene.start(session.welcomed ? 'Title' : 'Welcome')
    })
  }
}
