import Phaser from 'phaser'
import { speak } from '../audio/audio'
import { tint } from '../render/palette'
import type { StageScene } from '../scenes/stage'
import { bubbleTexture, buttonTexture } from './skin'

const WIDTH = 372
const HEIGHT = 74

/** The bubble a customer's words appear in. A tap finishes the line, another tap goes on. */
export class Speech extends Phaser.GameObjects.Container {
  private text: Phaser.GameObjects.BitmapText
  private tag: Phaser.GameObjects.Container | null = null
  private arrow: Phaser.GameObjects.Image
  private onTap: (() => void) | null = null

  constructor(
    private stage: StageScene,
    x: number,
    y: number,
  ) {
    super(stage, x, y)
    const paper = stage.add.image(0, -10, bubbleTexture(stage, WIDTH, HEIGHT, 194)).setOrigin(0)
    this.text = stage.add.bitmapText(14, 14, 'big', '').setTint(tint('ink', 1)).setMaxWidth(WIDTH - 30)
    this.arrow = stage.add.image(WIDTH - 14, HEIGHT - 13, 'props', 'icon-next').setVisible(false)
    this.add([paper, this.text, this.arrow])
    stage.add.existing(this)
    this.setVisible(false)
    const tap = () => this.onTap?.()
    stage.input.on('pointerdown', tap)
    stage.events.once('shutdown', () => stage.input.off('pointerdown', tap))
  }

  private showName(name: string | null) {
    this.tag?.destroy()
    this.tag = null
    if (!name) return
    const label = this.stage.add.bitmapText(12, 5, 'small', name).setTint(tint('ink', 1))
    const plate = this.stage.add.image(0, 0, buttonTexture(this.stage, Math.ceil(label.width) + 24, 21, 'mango', 'idle')).setOrigin(0)
    this.tag = this.stage.add.container(12, -12, [plate, label])
    this.add(this.tag)
  }

  /** Types the line with one voice blip every few letters. Resolves when the player moves on. */
  async say(name: string | null, line: string, voice: { step: number; syllable?: (() => void) | undefined }, stay = false) {
    this.showName(name)
    // Long lines switch to the smaller letters so that they always fit.
    this.text.setFont(line.length > 112 ? 'small' : 'big')
    this.setVisible(true).setAlpha(1)
    this.arrow.setVisible(false)
    let shown = 0
    await new Promise<void>((resolve) => {
      const finish = () => {
        timer.remove()
        this.text.setText(line)
        this.onTap = null
        resolve()
      }
      const timer = this.stage.time.addEvent({
        delay: 26,
        loop: true,
        callback: () => {
          shown++
          this.text.setText(line.slice(0, shown))
          const letter = line[shown - 1] ?? ''
          if (/[a-zñA-Z]/.test(letter) && shown % 3 === 1) {
            speak(voice.step + ((letter.charCodeAt(0) * 7) % 4) - 1)
            voice.syllable?.()
          }
          if (shown >= line.length) finish()
        },
      })
      this.onTap = finish
    })
    if (stay) return
    this.arrow.setVisible(true)
    const hop = this.stage.tweens.add({ targets: this.arrow, x: WIDTH - 11, duration: 260, yoyo: true, repeat: -1 })
    await new Promise<void>((resolve) => (this.onTap = resolve))
    this.onTap = null
    hop.remove()
    this.arrow.setVisible(false)
  }

  hide() {
    this.setVisible(false)
  }
}
