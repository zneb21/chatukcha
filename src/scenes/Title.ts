import Phaser from 'phaser'
import { playMusic } from '../audio/audio'
import { BRAND } from '../brand'
import { session, settings } from '../game/session'
import { applyUpdate, pwa } from '../platform/pwa'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { label } from '../ui/kit'
import { StageScene } from './stage'

/** The storefront at golden hour. */
export class Title extends StageScene {
  private fx!: Fx
  private tuktuk!: Phaser.GameObjects.Image
  private glow!: Phaser.GameObjects.Graphics
  private clock = 0

  constructor() {
    super('Title')
  }

  create() {
    this.fresh()
    const { view } = this
    playMusic('music-title')
    this.add.image(0, 0, 'front').setOrigin(0)
    this.glow = this.add.graphics()
    this.tuktuk = this.add.image(view.left - 140, 344, 'title', 'tuktuk-0').setOrigin(0)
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
    if (pwa.updateReady) add('Update', 'red', () => void applyUpdate())
    label(this, view.right - 14, view.top + 12, BRAND.notice, { align: 1, ramp: 'pink', step: 4 })
  }

  update(_time: number, delta: number) {
    this.clock += delta / 1000
    this.fx.update(delta)
    // The tuk-tuk passes every few seconds with its headlight on.
    const span = this.view.width + 420
    const x = this.view.left - 160 + ((this.clock * 62) % span)
    const bob = Math.floor(this.clock * 9) % 2
    this.tuktuk.setPosition(Math.round(x), 338).setFrame(`tuktuk-${bob}`)
    const g = this.glow.clear()
    for (let i = 0; i < 5; i++) g.fillStyle(tint('mango', i % 2 ? 4 : 3)).fillRect(Math.round(x) + 108 + i * 3, 384 + i * 2 + bob, 34 - i * 5, 1)
    // The strips along the roof breathe.
    if (Math.sin(this.clock * 2.2) > 0.2) for (let i = 0; i < 14; i++) g.fillStyle(tint('wall', 5)).fillRect(300 + i * 28, 143 - Math.round(Math.sin(i * 0.5) * 5), 5, 1)
  }
}
