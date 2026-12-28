import Phaser from 'phaser'
import { playMusic } from '../audio/audio'
import { BRAND } from '../brand'
import { street } from '../game/assets'
import { session, settings } from '../game/session'
import { canFillScreen, fillScreen } from '../platform/device'
import { applyUpdate, pwa } from '../platform/pwa'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { label } from '../ui/kit'
import { StageScene } from './stage'

/** Where the bulbs hang between the lamp post and the shop. */
const BULBS = [[192, 197], [208, 197], [224, 195], [240, 190], [256, 182], [271, 170], [287, 155], [303, 139]] as const
/** Where the tuk-tuk's wheels meet the road. */
export const ROAD = 404

/** The shop from the street, by day or by night. */
export class Title extends StageScene {
  private fx!: Fx
  private tuktuk!: Phaser.GameObjects.Image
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
    this.tuktuk = this.add.image(view.left - 180, ROAD, 'title', 'tuktuk-0').setOrigin(0, 1)
    const logo = this.add.image(240, view.top + 62, 'title', 'logo')
    if (!settings.calm) {
      logo.setY(view.top - 60)
      this.tweens.add({ targets: logo, y: view.top + 62, duration: 620, ease: 'Bounce.out', delay: 250 })
    }
    this.fx = new Fx(this, this.add.container())

    const latest = session.latest
    let x = 72
    const add = (text: string, ramp: 'mango' | 'wall' | 'teal' | 'red', onTap: () => void) => {
      const b = new Button(this, x, 406, text, { height: 32, ramp, onTap })
      x += b.width + 7
      return b
    }
    if (latest !== null)
      add('Continue', 'mango', () => {
        session.slot = latest
        this.goTo(session.current.today?.day === session.save.day ? 'Shop' : 'Morning')
      })
    else add('Open a shop', 'mango', () => this.goTo('Names', { slot: 0 }))
    if (latest !== null) add('Shops', 'wall', () => this.goTo('Shops'))
    add('Settings', 'wall', () => {
      this.scene.launch('Settings', { from: 'Title' })
      this.scene.pause()
    })
    add('About', 'wall', () => this.goTo('Credits'))
    if (canFillScreen()) add('Full screen', 'teal', () => void fillScreen())
    if (pwa.updateReady) add('Update', 'red', () => void applyUpdate())
    label(this, view.right - 14, view.top + 12, BRAND.notice, { align: 1, ...(this.night ? { ramp: 'pink', step: 4 } : { ramp: 'ink', step: 1 }) })
  }

  update(_time: number, delta: number) {
    this.clock += delta / 1000
    this.fx.update(delta)
    // The tuk-tuk passes every few seconds, and turns its headlight on after dark.
    const span = this.view.width + 460
    const x = this.view.left - 180 + ((this.clock * 62) % span)
    const bob = Math.floor(this.clock * 9) % 2
    this.tuktuk.setPosition(Math.round(x), ROAD - bob).setFrame(`tuktuk-${bob}`)
    const g = this.glow.clear()
    if (!this.night) return
    for (let i = 0; i < 5; i++) g.fillStyle(tint('mango', i % 2 ? 4 : 3)).fillRect(Math.round(x) + 170 + i * 3, ROAD - 52 + i * 3 - bob, 38 - i * 5, 1)
    // The bulbs over the pavement take turns to dim.
    BULBS.forEach(([bx, by], i) => Math.sin(this.clock * 1.6 + i * 2.1) > 0.55 && g.fillStyle(tint('mango', 3)).fillRect(bx - 2, by - 2, 4, 4))
  }
}
