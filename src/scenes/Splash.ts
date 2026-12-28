import Phaser from 'phaser'
import { loadShop, street } from '../game/assets'
import { session } from '../game/session'
import { canFillScreen, detectTablet, fillScreen } from '../platform/device'
import { CupView } from '../render/cupView'
import { tint } from '../render/palette'
import { Ride } from '../render/ride'
import { Button } from '../ui/button'
import { buttonTexture, panel } from '../ui/skin'
import { StageScene } from './stage'

const LINES = ['Pulling the tea...', 'Counting the pearls...', 'Chilling the ice...', 'Warming up the sign...']
const FONTS = ['huge', 'big', 'small']
const FULL = 0.92

/** Loads everything while a cup fills up and the tuk-tuk drives to the shop. The level in the cup is the real progress. */
export class Splash extends StageScene {
  private cup!: CupView
  private hint!: Phaser.GameObjects.BitmapText
  private ride!: Ride
  private card!: { x: number; y: number }
  private open: Phaser.GameObjects.Container | null = null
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
    for (const font of FONTS) this.load.image(font, `assets/${font}.png`).xml(font, `assets/${font}.xml`)
    this.load.atlas('title', 'assets/title.png', 'assets/title.json')
    this.load.image(street(), `assets/${street()}.png`)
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
    this.add.image(0, 0, street()).setOrigin(0)
    this.ride = new Ride(this, street() === 'front-night')
    this.add.image(240, view.top + 62, 'title', 'logo')
    // A note beside the shop: the cup that fills, and what is going on.
    this.card = { x: 86, y: view.top + 112 }
    const { x, y } = this.card
    panel(this, x, y, 176, 72)
    this.cup = new CupView(this, x + 30, y + 58, 'smallL', this.fill(0))
    this.hint = this.add.bitmapText(x + 58, y + 18, 'big', LINES[0]).setTint(tint('ink', 1)).setMaxWidth(110)
    this.time.addEvent({ delay: 1400, loop: true, callback: () => !this.opened && !this.failed && this.target < 1 && this.hint.setText(Phaser.Utils.Array.GetRandom(LINES)) })
    this.fetchEverything()
  }

  private fetchEverything() {
    this.failed = false
    this.load.off('progress').off('loaderror').off('complete')
    // A failed file counts as progress too, so only a complete delivery may fill the cup.
    this.load.on('progress', (value: number) => (this.target = Math.min(0.96, value)))
    this.load.on('loaderror', () => (this.failed = true))
    this.load.once('complete', () => (this.failed ? this.offerRetry() : (this.target = 1)))
    loadShop(this)
    this.load.start()
  }

  private offerRetry() {
    this.hint.setFont('small').setText("Some of the shop didn't arrive. Your save is safe.")
    this.again = new Button(this, this.card.x, this.card.y + 78, 'Try again', {
      onTap: () => {
        this.again?.destroy()
        this.hint.setFont('big').setText(LINES[0]!)
        this.fetchEverything()
      },
    })
  }

  private fill(level: number) {
    const amount = Math.min(FULL, level * FULL)
    return {
      layers: [
        { ramp: 'cha' as const, tone: 2.2, amount: Math.min(0.7, amount) },
        ...(amount > 0.7 ? [{ ramp: 'cha' as const, tone: 3.8, amount: amount - 0.7 }] : []),
      ],
      ice: level > 0.95 ? 6 : 0,
      slosh: level < 1 ? 3 : 0,
    }
  }

  update(time: number, delta: number) {
    // The tuk-tuk brings the shop: it reaches the door when everything has arrived, and waits there.
    this.ride.arrive(this.shown, time / 1000)
    if (this.open && !this.opened) this.open.setY(this.card.y + 90 + (Math.sin(time / 260) > 0.3 ? -2 : 0))
    if (this.opened || this.shown >= 1) return
    // Follows the real progress, with a pace that lets the tuk-tuk arrive at an easy speed.
    this.shown = Math.min(this.target, this.shown + delta / 1500)
    this.cup.look = this.fill(this.shown)
    this.cup.repaint()
    if (this.shown >= 1) void session.start().then(() => this.ready())
  }

  private ready() {
    document.documentElement.dataset.scene = 'ready'
    this.hint.setText('Your tea is ready.')
    const text = this.add.bitmapText(0, 0, 'big', 'Tap to open').setTint(tint('ink', 1))
    const wide = Math.ceil(text.width) + 40
    text.setPosition(20, 9)
    this.open = this.add.container(this.card.x + 88 - Math.round(wide / 2), this.card.y + 90, [this.add.image(0, 0, buttonTexture(this, wide, 36, 'mango', 'idle')).setOrigin(0), text])
    this.input.once('pointerup', () => {
      this.opened = true
      // Android's browser bars take a fifth of the height, so the first tap hides them.
      if (detectTablet(navigator) === 'android' && canFillScreen()) void fillScreen()
      this.scene.start(session.welcomed ? 'Title' : 'Welcome')
    })
  }
}
