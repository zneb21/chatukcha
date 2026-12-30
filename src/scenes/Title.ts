import type Phaser from 'phaser'
import { playMusic, playNote } from '../audio/audio'
import { MENU } from '../content/menu'
import { starsOf } from '../core/endless'
import { street } from '../game/assets'
import { session, settings } from '../game/session'
import { canFillScreen, fillScreen } from '../platform/device'
import type { CupView } from '../render/cupView'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { pwa } from '../platform/pwa'
import { Button } from '../ui/button'
import { Chip, label, versionTag } from '../ui/kit'
import { chainTexture, lightbox } from '../ui/skin'
import { drinkPicture } from './Supplier'
import { StageScene } from './stage'
import { Ride } from '../render/ride'

/** Where the bulbs hang between the lamp post and the shop. */
const BULBS = [[192, 197], [208, 197], [224, 195], [240, 190], [256, 182], [271, 170], [287, 155], [303, 139]] as const

/** The logo and the menu share this left edge. */
const LEFT = 80

/** The shop from the street, by day or by night. */
export class Title extends StageScene {
  private fx!: Fx
  private ride!: Ride
  private glow!: Phaser.GameObjects.Graphics
  private clock = 0
  private cup!: CupView
  private night = false
  private saving!: Chip

  constructor() {
    super('Title')
  }

  create() {
    this.fresh()
    const { view } = this
    playMusic('music-title')
    this.night = street() === 'front-night'
    this.add.image(0, 0, street()).setOrigin(0)
    this.glow = this.add.graphics()
    this.ride = new Ride(this, this.night)
    const logo = this.add.image(LEFT, view.top + 62, 'title', 'logo').setOrigin(0, 0.5)
    if (!settings.calm) {
      logo.setY(view.top - 60)
      this.tweens.add({ targets: logo, y: view.top + 62, duration: 620, ease: 'Bounce.out', delay: 250 })
    }
    this.fx = new Fx(this, this.add.container())

    versionTag(this)
    this.menu(logo)
    this.saving = new Chip(this, 0, view.bottom - 56, 'icon-lock', 'Saving for offline play. Keep wifi on.')
    this.saving.setX(Math.round(view.right - 12 - this.saving.wide)).setVisible(false)
    // The rest waits in the corner, out of the way of the two things people come for.
    const corner: [string, () => void][] = [
      ['icon-gear', () => {
        this.scene.launch('Settings', { from: 'Title' })
        this.scene.pause()
      }],
      ['icon-about', () => this.goTo('Credits')],
    ]
    if (canFillScreen()) corner.push(['icon-full', () => void fillScreen()])
    corner.forEach(([icon, onTap], i) => new Button(this, view.right - 48 - i * 42, view.top + 11, '', { icon, width: 36, height: 36, shape: 'badge', onTap }))
  }

  /**
   * A lit board on two chains under the logo: the shop as you left it, and below it the smaller choices.
   * It hangs close to the viewer and touches nothing in the street, so the tuk-tuk can pass behind it.
   */
  private menu(logo: Phaser.GameObjects.Image) {
    const { view } = this
    const latest = session.latest
    const slot = latest === null ? null : session.slots[latest]!
    const free = session.slots.findIndex((s) => !s)
    const width = 206
    const height = slot ? 162 : 154
    const [x, y] = [LEFT + 11, Math.min(view.top + 130, 418 - height)]
    lightbox(this, x, y, width, height)
    // The chains start behind the letters and come down together with them.
    const from = view.top + 66
    for (const at of [x + 8, x + width - 14]) {
      const chain = this.add.image(at, from, chainTexture(this, y - from)).setOrigin(0)
      this.children.moveBelow(chain, logo)
      if (!settings.calm) this.tweens.add({ targets: chain, y: { from: from - 122, to: from }, duration: 620, ease: 'Bounce.out', delay: 250 })
    }
    const wide = width - 24
    const stars = slot ? starsOf(slot.save) : 0
    // The last drink you learned stands on the board like the special of the day, taller than its frame. Tap it and it swirls.
    const special = slot && MENU.find((d) => d.id === slot.save.recipes.at(-1))
    this.cup = drinkPicture(this, x + width - 42, y + 58, special ?? MENU[0]!, false).wake()
    this.cup.setInteractive().on('pointerdown', () => {
      this.cup.live?.jolt(1.6)
      playNote('ice', 2, 0.5)
    })
    label(this, x + 14, y + 12, slot ? `Day ${slot.save.day}` : 'Hello!', { font: 'huge', ramp: 'teal', step: 0 })
    label(this, x + 14, y + 38, slot ? (stars ? `${slot.save.shop}, ${stars} ${stars === 1 ? 'star' : 'stars'}` : slot.save.shop) : 'Your tea shop is waiting.', { ramp: 'red', step: 1, width: width - 92 })
    if (!slot) {
      new Button(this, x + 12, y + 72, 'Open shop', { width: wide, height: 44, font: 'huge', onTap: () => this.goTo('Names', { slot: 0 }) })
      new Button(this, x + 12, y + 117, 'Use a backup', { width: wide, height: 28, font: 'small', shape: 'line', icon: 'icon-book', onTap: () => this.goTo('Shops') })
      return
    }
    new Button(this, x + 12, y + 66, 'Continue', { width: wide, height: 38, font: 'huge', onTap: () => {
      session.slot = latest!
      this.goTo(session.current.today?.day === session.save.day ? 'Shop' : 'Morning')
    } })
    new Button(this, x + 12, y + 107, 'Open a new shop', { width: wide, height: 25, font: 'small', shape: 'line', icon: 'icon-shop', onTap: () => {
      if (free >= 0) this.goTo('Names', { slot: free })
      else this.goTo('Shops', { message: 'All three places are taken. Close one to open a new shop.' })
    } })
    new Button(this, x + 12, y + 132, 'My shops and backups', { width: wide, height: 25, font: 'small', shape: 'line', icon: 'icon-book', onTap: () => this.goTo('Shops') })
  }

  update(_time: number, delta: number) {
    this.clock += delta / 1000
    this.fx.update(delta)
    this.cup.tick(delta / 1000)
    this.saving.setVisible(pwa.saved === 'saving')
    // The tuk-tuk stops at the shop for a while, then goes on its round.
    this.ride.tour(this.clock)
    const g = this.glow.clear()
    if (!this.night) return
    // The bulbs over the pavement take turns to dim.
    BULBS.forEach(([bx, by], i) => Math.sin(this.clock * 1.6 + i * 2.1) > 0.55 && g.fillStyle(tint('mango', 3)).fillRect(bx - 2, by - 2, 4, 4))
  }
}
