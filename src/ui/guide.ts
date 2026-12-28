import Phaser from 'phaser'
import type { Step } from '../core/bench'
import { textFont } from '../game/session'
import { tint } from '../render/palette'
import type { Gesture } from '../stations/kitchen'
import { paperTexture } from './skin'

/** One short sentence for each thing a hand can do. */
export const LESSONS: Record<Step['do'], string> = {
  scoop: 'Drag two scoops of tea into the filter.',
  water: 'Hold the kettle and pour to the red line.',
  steep: 'Let it steep. Watch the colour.',
  lift: 'Now! Tap the filter to lift it.',
  base: 'Tap this to pour it into the jug.',
  flavour: 'Tap the syrup to add its flavour.',
  sweeten: 'Hold the milk tin until the mark on the order.',
  technique: 'Pick the way the recipe is mixed.',
  size: 'Pick the cup size on the slip.',
  bottom: 'One tap is one scoop.',
  swirl: 'Take the cream, then rub it around the cup.',
  pour: 'Hold to pour. Let go at the line.',
  ice: 'Each tap changes the ice. Check the slip.',
  foam: 'Hold to add the cream on top.',
  top: 'Tap to sprinkle it on.',
  torch: 'Take the torch and sweep until it is golden.',
  seal: 'Tap the sealer to put the lid on.',
  serve: 'Beautiful. Serve it!',
  restart: 'Something extra went in. Use the bin and start again.',
}
export const GAME_LESSONS: Partial<Record<Gesture['kind'], string>> = {
  pull: 'Drag up high, then back down. Slow and tall. Four times!',
  shake: 'Shake left and right to a steady beat.',
  whisk: 'Draw quick circles in the bowl.',
  hold: 'Hold to blend. Let go in the orange window.',
}

/** A ghost hand that shows the next gesture, with one sentence beside it. */
export class Guide extends Phaser.GameObjects.Container {
  private hand: Phaser.GameObjects.Image
  private ring: Phaser.GameObjects.Graphics
  private note: Phaser.GameObjects.Container
  private paper: Phaser.GameObjects.Image
  private text: Phaser.GameObjects.BitmapText
  private clock = 0
  private key = ''

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, 0, 0)
    this.ring = scene.add.graphics()
    this.hand = scene.add.image(0, 0, 'props', 'hand-0').setOrigin(0.36, 0)
    this.paper = scene.add.image(0, 0, paperTexture(scene, 326, 24)).setOrigin(0.5, 0)
    this.text = scene.add.bitmapText(0, 7, textFont(), '').setOrigin(0.5, 0).setTint(tint('ink', 1))
    this.note = scene.add.container(x, y, [this.paper, this.text])
    this.add([this.ring, this.hand, this.note])
    scene.add.existing(this)
    this.setVisible(false)
  }

  show(sentence: string, gesture: Gesture) {
    const key = sentence + gesture.kind + ('x' in gesture ? `${gesture.x},${gesture.y}` : '')
    if (key !== this.key) {
      this.key = key
      this.clock = 0
      this.text.setText(sentence).setY(this.text.font === 'big' ? 3 : 7)
    }
    this.gesture = gesture
    this.setVisible(true)
  }
  private gesture: Gesture = { kind: 'wait' }

  moveNote(y: number) {
    this.note.setY(y)
  }

  hide() {
    this.key = ''
    this.setVisible(false)
  }

  update(delta: number) {
    if (!this.visible) return
    this.clock += delta / 1000
    const g = this.gesture
    this.ring.clear()
    this.hand.setVisible(g.kind !== 'wait')
    if (g.kind === 'wait') return
    let { x, y } = g
    let down = false
    const t = this.clock % 1.6
    if (g.kind === 'tap') down = t % 0.8 < 0.25
    else if (g.kind === 'hold') down = t > 0.3
    else if (g.kind === 'drag') {
      const k = Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp((t - 0.3) / 0.9, 0, 1))
      down = t > 0.2 && t < 1.3
      x += (g.to.x - x) * k
      y += (g.to.y - y) * k
    } else if ('size' in g) {
      down = true
      const a = this.clock * (g.kind === 'pull' ? 3.4 : g.kind === 'whisk' ? 11 : 9)
      if (g.kind === 'pull') y += Math.cos(a) * g.size * 0.5
      else if (g.kind === 'shake') x += Math.sin(a) * g.size
      else {
        x += Math.cos(a) * g.size
        y += Math.sin(a) * g.size * 0.35
      }
    }
    this.hand.setFrame(down ? 'hand-1' : 'hand-0').setPosition(Math.round(x), Math.round(y))
    // Corner brackets, like a viewfinder, so the target is clear without any glow.
    const pad = 16 + (Math.sin(this.clock * 6) > 0 ? 1 : 0)
    if (!('size' in g)) {
      this.ring.fillStyle(tint('mango', 3))
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) this.ring.fillRect(g.x + sx * pad - (sx > 0 ? 7 : 0), g.y + sy * pad, 8, 2).fillRect(g.x + sx * pad, g.y + sy * pad - (sy > 0 ? 7 : 0), 2, 8)
    }
  }
}
