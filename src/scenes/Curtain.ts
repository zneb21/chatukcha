import Phaser from 'phaser'
import { play } from '../audio/audio'
import { settings } from '../game/session'
import { shade, type Ramp } from '../render/palette'
import { Pixels } from '../render/pixels'
import { upload } from '../render/texture'

const BANDS: readonly (readonly [Ramp, number])[] = [['teal', 1], ['mango', 3], ['cha', 2], ['ink', 1]]

/** A scene change: a wave of flame-edged cloth crosses the screen, and the next scene is there when it passes. */
export class Curtain extends Phaser.Scene {
  constructor() {
    super('Curtain')
  }

  create({ from, to, data }: { from: string; to: string; data?: object }) {
    this.scene.bringToTop()
    const { width, height } = this.scale
    const reach = width + 150
    const cloth = this.add.image(-reach, 0, this.cloth(reach + 40, height)).setOrigin(0)
    play('slide', { volume: 0.7 })
    const swap = () => {
      this.scene.stop(from)
      this.scene.launch(to, data)
      this.scene.bringToTop()
    }
    if (settings.calm) {
      swap()
      this.scene.stop()
      return
    }
    this.tweens.chain({
      targets: cloth,
      tweens: [
        { x: -30, duration: 300, ease: 'Quad.in', onComplete: swap },
        { x: -30, duration: 110 },
        { x: width + 90, duration: 320, ease: 'Quad.out', onStart: () => cloth.setFlipX(true) },
      ],
      onComplete: () => this.scene.stop(),
    })
  }

  private cloth(width: number, height: number) {
    const key = `cloth-${width}x${height}`
    if (this.textures.exists(key)) return key
    const p = new Pixels(width, height)
    for (let y = 0; y < height; y++) {
      // Curled teeth: each flame leans forward and hooks back on itself.
      const t = (y % 56) / 56
      const edge = Math.sin(t * Math.PI) ** 0.7 * 52 + (t > 0.55 && t < 0.8 ? -10 : 0)
      BANDS.forEach(([ramp, step], i) => p.row(0, width - 86 + edge - i * 11, y, shade(ramp, step)))
    }
    return upload(this, key, p)
  }
}
