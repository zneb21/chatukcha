import Phaser from 'phaser'
import { play, playMusic } from '../audio/audio'
import { detectTablet, isInstalled, keepAwake } from '../platform/device'
import { applyUpdate, install, pwa } from '../platform/pwa'
import { keepData, load, save, storageStatus } from '../platform/storage'
import { CupView } from '../render/cupView'
import { measure } from '../render/screen'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { paperTexture } from '../ui/skin'

const HELP = {
  ipad: ['Tap Share in Safari', 'Choose Add to Home Screen', 'Keep Open as Web App on'],
  android: ['Open the Chrome menu', 'Choose Add to Home screen', 'Then choose Install'],
  computer: ['Open this page on your tablet', 'to install it as an app', ''],
}

/** Checks that a tablet can do everything the game needs: sharp pixels, dragging, sound, saving and offline play. */
export class Check extends Phaser.Scene {
  private served = 0
  private facts!: Phaser.GameObjects.BitmapText
  private count!: Phaser.GameObjects.BitmapText

  constructor() {
    super('Check')
  }

  create() {
    const { width, height } = this.scale
    const floor = height - 34
    this.add.image(Math.round(width / 2), height, 'counter').setOrigin(0.5, 1)
    playMusic('music-title')
    keepAwake(true)
    keepData()

    const paper = this.add.image(14, 14, paperTexture(this, 218, 112)).setOrigin(0)
    this.facts = this.add.bitmapText(paper.x + 10, paper.y + 8, 'small', '').setTint(tint('ink', 1)).setLineSpacing(3)
    this.count = this.add.bitmapText(Math.round(width / 2), 22, 'big', '').setOrigin(0.5, 0).setTint(tint('ink', 1))
    void load<number>('check-served').then((value) => {
      this.served = value ?? 0
      this.showCount()
    })

    const spot = { x: Math.round(width * 0.7), y: floor }
    this.add.ellipse(spot.x, spot.y - 1, 62, 13, tint('teal', 4)).setStrokeStyle(1, tint('teal', 1))
    this.add.bitmapText(spot.x, spot.y + 10, 'small', 'Drag the drink here').setOrigin(0.5, 0).setTint(tint('ink', 1))
    this.addCup({ x: Math.round(width * 0.4), y: floor }, spot)

    const right = width - 14
    const actions: [string, () => void][] = [['Install', () => void install()], ['Update', () => void applyUpdate()]]
    actions.forEach(([label, onTap], i) => {
      const button = new Button(this, 0, 14 + i * 32, label, { onTap, ramp: 'teal' })
      button.setX(right - button.width)
      this.events.on('update', () => button.setVisible(i === 0 ? pwa.canInstall : pwa.updateReady))
    })
    this.time.addEvent({ delay: 500, loop: true, startAt: 500, callback: () => this.showFacts() })

    const redraw = () => this.scene.restart()
    this.scale.on('resize', redraw)
    this.events.once('shutdown', () => this.scale.off('resize', redraw))
    document.documentElement.dataset.scene = 'check'
  }

  private addCup(home: { x: number; y: number }, spot: { x: number; y: number }) {
    const cup = new CupView(this, home.x, home.y, 'L', {
      layers: [
        { ramp: 'cha', tone: 2.2, amount: 0.7 },
        { ramp: 'cha', tone: 3.8, amount: 0.22 },
      ],
      ice: 6,
      sealed: true,
      straw: 'teal',
    })
    cup.setName('cup').setInteractive({ draggable: true })
    cup.on('drag', (_p: unknown, x: number, y: number) => cup.setPosition(Math.round(x), Math.round(y)))
    cup.on('dragend', () => {
      const close = Phaser.Math.Distance.Between(cup.x, cup.y, spot.x, spot.y) < 60
      play('place')
      this.tweens.add({ targets: cup, ...(close ? spot : home), duration: 140, ease: 'Quad.out' })
      if (!close) return
      cup.disableInteractive()
      play('perfect')
      this.served++
      this.showCount()
      void save('check-served', this.served)
      this.time.delayedCall(700, () => {
        cup.destroy()
        this.addCup(home, spot)
      })
    })
  }

  private showCount() {
    this.count.setText(`Drinks served: ${this.served}`)
    document.documentElement.dataset.served = String(this.served)
  }

  private showFacts() {
    const view = measure()
    const tablet = detectTablet(navigator)
    const installed = isInstalled()
    this.facts.setText([
      `Pixels: ${view.width} x ${view.height} at ${view.scale}x`,
      `Speed: ${Math.round(this.game.loop.actualFps)} frames a second`,
      `Saving: ${storageStatus.working ? 'working' : 'blocked by the browser'}`,
      `Offline: ${pwa.offlineReady ? 'ready' : 'getting ready...'}`,
      `Installed: ${installed ? 'yes' : 'not yet'}`,
      ...(installed ? ['', 'Everything is ready to play.'] : HELP[tablet]),
    ])
    document.documentElement.dataset.offline = String(pwa.offlineReady)
  }
}
