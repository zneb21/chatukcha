import Phaser from 'phaser'
import { play } from '../audio/audio'
import { tint, type Ramp } from '../render/palette'
import { buttonTexture, type ButtonState } from './skin'

/** Smallest comfortable touch target, about 9 mm on both tablets. */
export const TOUCH = 24

export class Button extends Phaser.GameObjects.Container {
  private face: Phaser.GameObjects.Image
  private label: Phaser.GameObjects.BitmapText
  private state2: ButtonState = 'idle'

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    private options: { width?: number; height?: number; ramp?: Ramp; font?: 'big' | 'small'; onTap: () => void },
  ) {
    super(scene, x, y)
    const font = options.font ?? 'big'
    this.label = scene.add.bitmapText(0, 0, font, text).setTint(tint('ink', 1))
    const width = options.width ?? Math.max(TOUCH, Math.ceil(this.label.width) + 20)
    const height = Math.max(TOUCH, options.height ?? 26)
    this.setSize(width, height)
    this.face = scene.add.image(0, 0, buttonTexture(scene, width, height, options.ramp ?? 'mango', 'idle')).setOrigin(0)
    this.add([this.face, this.label])
    this.setName(`button:${text}`)
    this.paint('idle')
    // The hit area reaches a little past the artwork, so a near miss still counts.
    this.face.setInteractive(new Phaser.Geom.Rectangle(-3, -3, width + 6, height + 6), Phaser.Geom.Rectangle.Contains)
    this.face.on('pointerdown', () => {
      if (this.state2 === 'off') return
      this.paint('down')
      play('tap')
    })
    this.face.on('pointerout', () => this.state2 === 'down' && this.paint('idle'))
    this.face.on('pointerup', () => {
      if (this.state2 !== 'down') return
      this.paint('idle')
      options.onTap()
    })
    scene.add.existing(this)
  }

  setText(text: string) {
    this.label.setText(text)
    this.setName(`button:${text}`)
    this.paint(this.state2)
    return this
  }

  setEnabled(enabled: boolean) {
    this.paint(enabled ? 'idle' : 'off')
    return this
  }

  private paint(state: ButtonState) {
    this.state2 = state
    this.face.setTexture(buttonTexture(this.scene, this.width, this.height, this.options.ramp ?? 'mango', state))
    const big = (this.options.font ?? 'big') === 'big'
    this.label.setPosition(Math.round((this.width - this.label.width) / 2), Math.round((this.height - (big ? 12 : 8)) / 2) - (big ? 2 : 3) + (state === 'down' ? 2 : 0))
    this.label.setAlpha(1).setTint(tint('ink', state === 'off' ? 2 : 1))
  }
}
