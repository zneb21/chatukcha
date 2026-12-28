import Phaser from 'phaser'
import { loadShop } from '../game/assets'
import { session } from '../game/session'
import { canFillScreen, detectTablet, fillScreen } from '../platform/device'
import { CupView } from '../render/cupView'
import { shade, tint } from '../render/palette'
import { hash, Pixels } from '../render/pixels'
import { upload } from '../render/texture'
import { Button } from '../ui/button'

const LINES = ['Pulling the tea...', 'Counting the pearls...', 'Chilling the ice...', 'Warming up the sign...']
const FULL = 0.92

/** Loads everything while a cup fills up. The level in the cup is the real progress. */
export class Splash extends Phaser.Scene {
  private cup!: CupView
  private hint!: Phaser.GameObjects.BitmapText
  private tuktuk!: Phaser.GameObjects.Image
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
    this.load.bitmapFont('big', 'assets/big.png', 'assets/big.xml')
    this.load.bitmapFont('small', 'assets/small.png', 'assets/small.xml')
    this.load.atlas('title', 'assets/title.png', 'assets/title.json')
  }

  create() {
    this.paintSky()
    const { width, height } = this.scale
    this.cup = new CupView(this, Math.round(width / 2), Math.round(height * 0.66), 'L', this.fill(0))
    this.add.image(Math.round(width / 2), Math.round(height * 0.2), 'title', 'logo')
    this.tuktuk = this.add.image(0, Math.round(height * 0.7), 'title', 'tuktuk-0').setOrigin(1, 1)
    this.hint = this.add.bitmapText(Math.round(width / 2), Math.round(height * 0.8), 'small', LINES[0]).setOrigin(0.5, 0).setTint(tint('pink', 4))
    this.time.addEvent({ delay: 1400, loop: true, callback: () => !this.opened && !this.failed && this.target < 1 && this.hint.setText(Phaser.Utils.Array.GetRandom(LINES)) })
    this.scale.on('resize', this.redraw, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.redraw, this))
    this.fetchEverything()
  }

  private redraw() {
    if (!this.opened) this.scene.restart()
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
    this.hint.setText("Some of the shop didn't arrive. Your save is safe.")
    const { width, height } = this.scale
    this.again = new Button(this, 0, 0, 'Try again', {
      onTap: () => {
        this.again?.destroy()
        this.hint.setText(LINES[0]!)
        this.fetchEverything()
      },
    })
    this.again.setPosition(Math.round((width - this.again.width) / 2), Math.round(height * 0.87))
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
    const { width } = this.scale
    // The tuk-tuk brings the shop: it crosses the street as the loading goes on.
    this.tuktuk.setX(Math.round(-10 + (width + 140) * this.shown)).setFrame(`tuktuk-${Math.floor(time / 110) % 2}`)
    if (this.opened || this.shown >= 1) return
    // Follows the real progress, with a pace that keeps a fast start readable for about a second.
    this.shown = Math.min(this.target, this.shown + delta / 900)
    this.cup.look = this.fill(this.shown)
    this.cup.repaint()
    if (this.shown >= 1) void session.start().then(() => this.ready())
  }

  private ready() {
    document.documentElement.dataset.scene = 'ready'
    this.hint.setText('Tap to open')
    this.time.addEvent({ delay: 550, loop: true, callback: () => this.hint.setVisible(!this.hint.visible || this.opened) })
    this.input.once('pointerup', () => {
      this.opened = true
      // Android's browser bars take a fifth of the height, so the first tap hides them.
      if (detectTablet(navigator) === 'android' && canFillScreen()) void fillScreen()
      this.scene.start(session.welcomed ? 'Title' : 'Welcome')
    })
  }

  private paintSky() {
    const { width, height } = this.scale
    const p = new Pixels(width, height)
    const bands = [shade('ube', 0), shade('ube', 1), shade('berry', 1), shade('berry', 2), shade('berry', 3), shade('cha', 3), shade('mango', 4)]
    const horizon = height * 0.7
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (y >= horizon) {
          p.set(x, y, shade('ink', y < horizon + 3 ? 2 : hash(x >> 2, y, 1) > 0.94 ? 2 : 1))
          continue
        }
        // Bands meet in long, uneven strokes, like brushed cloud.
        const at = (y / horizon) * bands.length + (hash(x >> 4, y >> 1, 2) - 0.5) * 0.5
        p.set(x, y, bands[Math.max(0, Math.min(bands.length - 1, Math.floor(at)))]!)
      }
    this.add.image(0, 0, upload(this, 'splash-sky', p)).setOrigin(0)
  }
}
