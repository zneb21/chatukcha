import Phaser from 'phaser'
import { isPhone } from '../platform/device'
import { play } from '../audio/audio'
import { tint, type Ramp } from '../render/palette'
import { badgeTexture, buttonTexture, lineTexture, type ButtonState } from './skin'

/** Smallest comfortable touch target, about 9 mm on both tablets. */
export const TOUCH = 24

/** Every picture on a button stands in a square of this size. */
const ICON = 22

const CAPITALS = { small: [0, 9], big: [2, 11], huge: [2, 15] } as const

interface Options {
  width?: number
  height?: number
  ramp?: Ramp
  font?: 'huge' | 'big' | 'small'
  /** A second, smaller line below the label. */
  note?: string
  /** Picture from the props sheet, drawn before the label. */
  icon?: string
  /** A thick key unless it says otherwise: a round badge for one picture, or a plain line on a menu. */
  shape?: 'key' | 'badge' | 'line'
  /** Sound for a tap, or null for buttons that make their own. */
  sound?: string | null
  onTap: () => void
}

export class Button extends Phaser.GameObjects.Container {
  private face: Phaser.GameObjects.Image
  private label: Phaser.GameObjects.BitmapText
  private icon: Phaser.GameObjects.Image | null = null
  private note: Phaser.GameObjects.BitmapText | null = null
  private state2: ButtonState = 'idle'
  private ramp: Ramp

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    private options: Options,
  ) {
    super(scene, Math.round(x), Math.round(y))
    this.ramp = options.ramp ?? 'mango'
    const font = options.font ?? 'big'
    this.label = scene.add.bitmapText(0, 0, font, text).setTint(tint('ink', 1))
    const iconWidth = options.icon ? ICON + (text ? 4 : 0) : 0
    const width = options.width ?? Math.max(TOUCH, Math.ceil(this.label.width) + (text ? 20 : 12) + iconWidth)
    const height = Math.max(TOUCH, options.height ?? 26)
    this.setSize(width, height)
    this.face = scene.add.image(0, 0, this.skin(width, height, 'idle')).setOrigin(0)
    this.add([this.face, this.label])
    if (options.icon) {
      this.icon = scene.add.image(0, 0, 'props', options.icon)
      this.add(this.icon)
    }
    if (options.note) this.add((this.note = scene.add.bitmapText(0, 0, 'small', options.note).setTint(tint('ink', 1))))
    this.setName(`button:${text || options.icon}`)
    this.paint('idle')
    // The hit area reaches a little past the artwork, so a near miss still counts.
    // Along the bottom it reaches the edge of the screen, where thumbs land.
    const below = this.y > 380 ? 448 - this.y : height + 3
    const above = isPhone() && y >= 410 ? 7 : 3
    this.face.setInteractive(new Phaser.Geom.Rectangle(-3, -above, width + 6, below + above), Phaser.Geom.Rectangle.Contains)
    this.face.on('pointerdown', () => {
      if (this.state2 === 'off') return
      this.paint('down')
      if (options.sound !== null) play(options.sound ?? 'tap')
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

  setRamp(ramp: Ramp) {
    if (ramp !== this.ramp) {
      this.ramp = ramp
      this.paint(this.state2)
    }
    return this
  }

  setEnabled(enabled: boolean) {
    if (enabled === (this.state2 === 'off')) this.paint(enabled ? 'idle' : 'off')
    return this
  }

  get enabled() {
    return this.state2 !== 'off'
  }

  private skin(width: number, height: number, state: ButtonState) {
    if (this.options.shape === 'badge') return badgeTexture(this.scene, width, state)
    if (this.options.shape === 'line') return lineTexture(this.scene, width, height, state)
    return buttonTexture(this.scene, width, height, this.ramp, state)
  }

  private paint(state: ButtonState) {
    this.state2 = state
    this.face.setTexture(this.skin(this.width, this.height, state))
    // Rows from the top of the letters' box to the capitals, and their height.
    const [above, high] = CAPITALS[this.options.font ?? 'big']
    if (this.options.shape === 'line') {
      // The words start at the left like every line of a menu, and the picture closes it on the right.
      this.label.setPosition(8, Math.round((this.height - high) / 2) - above).setTint(tint('teal', 0))
      this.icon?.setPosition(this.width - ICON / 2 - 6, Math.round(this.height / 2))
      return
    }
    const sink = state === 'down' ? 3 : 0
    const gap = this.icon && this.label.text ? 4 : 0
    const wide = this.label.width + (this.icon ? ICON + gap : 0)
    const x = Math.round((this.width - wide) / 2)
    this.icon?.setPosition(x + ICON / 2, Math.round(this.height / 2) - (this.options.shape === 'badge' ? 0 : 2) + sink).setAlpha(state === 'off' ? 0.5 : 1)
    this.label.setPosition(x + (this.icon ? ICON + gap : 0), Math.round((this.height - 4 - high - (this.note ? 15 : 0)) / 2) - above + 1 + sink)
    this.note?.setPosition(Math.round((this.width - this.note.width) / 2), this.height - 21 + sink)
    const pale = state !== 'off' && ['teal', 'moss', 'berry', 'red', 'cocoa', 'blue', 'ube'].includes(this.ramp)
    this.label.setTint(pale ? tint('wall', 5) : state === 'off' ? tint('wall', 0) : tint('ink', 1))
  }
}
