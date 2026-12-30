import Phaser from 'phaser'
import { play } from '../audio/audio'
import { session, settings } from '../game/session'
import { isAndroidApp } from '../platform/device'
import { applyUpdate, onUpdate, pwa } from '../platform/pwa'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { panel } from '../ui/skin'

const WIDTH = 352
const HEIGHT = 40
const HIDDEN = -64
const SHOWN = 12
/** While one of these runs the sign stays away: a drink could be lost, or there is nothing to come back to yet. */
const BUSY = ['Shop', 'Splash', 'Welcome', 'Names', 'Signature', 'Curtain']

/** A small sign that drops from the top of any screen: a new version has arrived, or the game now works offline. */
export class News extends Phaser.Scene {
  private sign!: Phaser.GameObjects.Container
  private out = false
  private saved = false

  constructor() {
    super('News')
  }

  create({ saved = false }: { saved?: boolean }) {
    this.out = false
    this.saved = saved && !pwa.updateReady
    const back = panel(this, 0, 0, WIDTH, HEIGHT).setInteractive()
    const words = this.add.bitmapText(14, 9, 'big', this.saved ? 'Saved! It now opens without wifi' : 'A new version is ready').setTint(tint('ink', 1))
    const later = new Button(this, WIDTH - 62, 7, 'Later', { font: 'small', ramp: 'wall', width: 54, height: 28, onTap: () => this.away() })
    const now = new Button(this, WIDTH - 162, 6, 'Update now', { width: 96, height: 30, onTap: () => {
      now.setText('Updating...').setEnabled(false)
      later.setEnabled(false)
      void session.keepNow().then((saved) => {
        if (!saved) {
          words.setText('Save failed. Back up first.')
          now.setText('Retry').setEnabled(true)
          later.setEnabled(true)
          return
        }
        applyUpdate()
        // The app itself keeps running while the browser downloads the new one.
        if (isAndroidApp) this.away()
      })
    } })
    if (this.saved) {
      now.setVisible(false)
      later.setText('Great')
    }
    this.sign = this.add.container(0, HIDDEN, [back, words, now, later])
    // An update that arrives meanwhile is the more important news.
    if (this.saved) this.events.once('shutdown', onUpdate(() => this.scene.restart({})))
    this.place()
    this.scale.on('resize', this.place, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.place, this))
  }

  private place() {
    this.sign.setX(Math.round((this.scale.width - WIDTH) / 2))
  }

  /** The new version opens by itself the next time the game starts. */
  private away() {
    this.move(HIDDEN, () => this.scene.stop())
  }

  private move(y: number, done?: () => void) {
    this.tweens.killTweensOf(this.sign)
    if (settings.calm) {
      this.sign.setY(y)
      return done?.()
    }
    this.tweens.add({ targets: this.sign, y, duration: 340, ease: y === SHOWN ? 'Back.out' : 'Quad.in', onUpdate: () => this.sign.setY(Math.round(this.sign.y)), onComplete: done })
  }

  update() {
    const free = !BUSY.some((key) => this.scene.isActive(key) || this.scene.isPaused(key))
    // Menus bring themselves to the front, and would swallow the taps.
    if (free && this.scene.manager.scenes.at(-1) !== this) this.scene.bringToTop()
    if (free === this.out) return
    this.out = free
    if (free) play('bell', { volume: 0.5 })
    if (free && this.saved) this.time.delayedCall(6000, () => this.away())
    this.move(free ? SHOWN : HIDDEN)
  }
}
