import type Phaser from 'phaser'
import { playMusic } from '../audio/audio'
import { street } from '../game/assets'
import { session, settings } from '../game/session'
import { canFillScreen, fillScreen } from '../platform/device'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { label } from '../ui/kit'
import { panel } from '../ui/skin'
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
  private night = false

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

    this.menu()
    // The rest waits in the corner, out of the way of the two things people come for.
    const corner: [string, () => void][] = [
      ['icon-gear', () => {
        this.scene.launch('Settings', { from: 'Title' })
        this.scene.pause()
      }],
      ['icon-about', () => this.goTo('Credits')],
    ]
    if (canFillScreen()) corner.push(['icon-full', () => void fillScreen()])
    corner.forEach(([icon, onTap], i) => new Button(this, view.right - 42 - i * 36, view.top + 12, '', { icon, width: 30, height: 30, ramp: 'wall', onTap }))
  }

  /** Under the logo: the shop as you left it, and below it a new one. */
  private menu() {
    const { view } = this
    const latest = session.latest
    const free = session.slots.findIndex((slot) => !slot)
    const [x, y, width] = [LEFT + 11, view.top + 128, 206]
    panel(this, x, y, width, latest === null ? 100 : 148)
    const plate = { width: width - 28, height: 54, font: 'huge' as const }
    if (latest === null) {
      label(this, x + width / 2, y + 14, 'Your tea shop is waiting.', { align: 0.5 })
      new Button(this, x + 14, y + 32, 'Open shop', { ...plate, note: 'Day 1 starts here', onTap: () => this.goTo('Names', { slot: 0 }) })
      return
    }
    const { save } = session.slots[latest]!
    new Button(this, x + 14, y + 14, `Day ${save.day}`, { ...plate, note: `Continue ${save.shop}`, onTap: () => {
      session.slot = latest
      this.goTo(session.current.today?.day === session.save.day ? 'Shop' : 'Morning')
    } })
    new Button(this, x + 14, y + 74, 'Open a new shop', { width: width - 28, height: 32, ramp: 'wall', onTap: () => {
      if (free >= 0) this.goTo('Names', { slot: free })
      else this.goTo('Shops', { message: 'All three places are taken. Close one to open a new shop.' })
    } })
    new Button(this, x + 14, y + 110, 'My shops and backups', { width: width - 28, height: 26, font: 'small', ramp: 'wall', onTap: () => this.goTo('Shops') })
  }

  update(_time: number, delta: number) {
    this.clock += delta / 1000
    this.fx.update(delta)
    // The tuk-tuk stops at the shop for a while, then goes on its round.
    this.ride.tour(this.clock)
    const g = this.glow.clear()
    if (!this.night) return
    // The bulbs over the pavement take turns to dim.
    BULBS.forEach(([bx, by], i) => Math.sin(this.clock * 1.6 + i * 2.1) > 0.55 && g.fillStyle(tint('mango', 3)).fillRect(bx - 2, by - 2, 4, 4))
  }
}
