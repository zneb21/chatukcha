import Phaser from 'phaser'
import type { CupLook } from './cup'
import { CupView } from './cupView'
import { tint, type Ramp } from './palette'

export type Mood = 'neutral' | 'talk' | 'happy' | 'laugh' | 'unsure' | 'sad' | 'wow' | 'sip'

interface Hands {
  hands: Record<string, { hold: [number, number]; sip: [number, number] }>
}

export const atlasFor = (scene: Phaser.Scene, look: string) => (scene.textures.get('people').has(`${look}-body`) ? 'people' : 'friends')
export const hasLook = (scene: Phaser.Scene, look: string) => scene.textures.exists(atlasFor(scene, look)) && scene.textures.get(atlasFor(scene, look)).has(`${look}-body`)

const WIDTH = 176
const HEIGHT = 216

/** A customer. The origin is where they stand, at the middle of the bottom edge. */
export class Person extends Phaser.GameObjects.Container {
  private atlas: string
  private body2: Phaser.GameObjects.Image
  private head: Phaser.GameObjects.Image
  private face: Phaser.GameObjects.Image
  private arm: Phaser.GameObjects.Image
  /** Arms resting on the counter, with the shade they cast on it. */
  private shades: Phaser.GameObjects.Image[] = []
  private lean: Phaser.GameObjects.Image | null = null
  /** Both arms swinging, while the customer walks with empty hands. */
  private swing: Phaser.GameObjects.Image
  /** Holds the arms once they lie on a counter that is drawn in front of the body. */
  private top: Phaser.GameObjects.Container | null = null
  private cup: CupView | null = null
  /** Sips still to take off the drink, as a share of what was in it. */
  private drunk = 0
  private mood: Mood = 'neutral'
  private clock = Math.random() * 5
  private blinkAt = 2
  private talking = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly look: string,
  ) {
    super(scene, x, y)
    this.atlas = atlasFor(scene, look)
    const part = (name: string) => scene.add.image(-WIDTH / 2, -HEIGHT, this.atlas, `${look}-${name}`).setOrigin(0)
    this.body2 = part('body')
    this.head = part('head')
    this.face = part('blink').setVisible(false)
    this.arm = part('arm-rest')
    this.swing = part('walk-2').setVisible(false)
    this.add([this.body2, this.head, this.face, this.swing, this.arm])
    if (scene.textures.get(this.atlas).has(`${look}-arm-lean`)) {
      const lean = (this.lean = part('arm-lean'))
      this.shades = [part('arm-lean'), part('arm-rest')].map((shade) => {
        const { width, height } = shade.frame.realWidth ? { width: shade.frame.realWidth, height: shade.frame.realHeight } : shade
        // Only the part in front of the counter's edge has anything to fall on.
        return shade.setPosition(shade.x + 4, shade.y + 3).setCrop(0, HEIGHT, width, height - HEIGHT).setTint(tint('ink', 1)).setTintMode(Phaser.TintModes.FILL).setAlpha(0.32)
      })
      this.addAt(this.shades, 0)
      this.addAt(lean, this.getIndex(this.arm))
    }
    scene.add.existing(this)
  }

  /** Lays the arms on top of whatever `layer` is drawn over, such as the counter. */
  leanOn(layer: Phaser.GameObjects.Container) {
    if (!this.lean || this.top) return this
    const top = (this.top = this.scene.add.container(this.x, this.y))
    layer.add(top)
    top.add([...this.shades, this.lean, ...(this.cup ? [this.cup] : []), this.arm])
    const follow = () => top.setPosition(this.x, this.y).setAlpha(this.alpha).setVisible(this.visible)
    this.scene.events.on('postupdate', follow)
    this.once('destroy', () => {
      this.scene?.events.off('postupdate', follow)
      top.destroy()
    })
    return this
  }

  /** While walking, the arms stay behind the counter like the rest of the body. */
  private tuck(on: boolean) {
    if (!this.top) return
    for (const arm of [this.lean!, this.arm]) if (on) arm.setCrop(0, 0, WIDTH, HEIGHT)
      else arm.setCrop()
    for (const shade of this.shades) shade.setAlpha(on ? 0 : 0.32)
  }

  /** Empty hands swing with every step. With a drink, the arms stay as they are. */
  private stride(step: number | null) {
    const free = step !== null && !this.cup
    this.swing.setVisible(free)
    if (free) this.swing.setFrame(`${this.look}-walk-${[1, 2, 3, 2][step % 4]}`)
    for (const arm of [this.lean, this.arm]) arm?.setVisible(!free)
  }

  setMood(mood: Mood) {
    this.mood = mood
    this.showFace(mood)
    return this
  }

  private showFace(face: Mood | 'blink') {
    this.face.setVisible(face !== 'neutral')
    if (face !== 'neutral') this.face.setFrame(`${this.look}-${face}`)
  }

  /** Opens the mouth for a moment, once per spoken syllable. */
  syllable() {
    this.talking = 0.09
    if (this.mood === 'neutral' || this.mood === 'happy') this.showFace(this.mood === 'happy' ? 'laugh' : 'talk')
  }

  /** Puts a small cup in the customer's hand. */
  give(shape: 'smallR' | 'smallL' | 'smallT', look: CupLook) {
    this.cup?.destroy()
    this.cup = new CupView(this.scene, 0, 0, shape, { ...look, sealed: false, straw: look.straw ?? 'mango' }).wake()
    this.drunk = 0
    const box = this.top ?? this
    box.addAt(this.cup, box.getIndex(this.arm))
    this.raise(false)
  }

  clearCup() {
    this.cup?.destroy()
    this.cup = null
    this.arm.setFrame(`${this.look}-arm-rest`)
    this.shades[1]?.setVisible(true)
  }

  /** Holds the cup low, or lifts it for a sip. */
  raise(up: boolean) {
    const { hands } = (this.scene.textures.get(this.atlas).customData as { meta: Hands }).meta
    const [x, y] = hands[this.look]?.[up ? 'sip' : 'hold'] ?? [70, 176]
    this.arm.setFrame(`${this.look}-${up ? 'arm-sip' : 'arm-hold'}`)
    this.shades[1]?.setVisible(false)
    this.cup?.setPosition(x - WIDTH / 2, y - HEIGHT + (up ? 22 : 18))
    this.setMood(up ? 'sip' : 'neutral')
    this.cup?.live?.jolt(0.5)
    if (up) this.drunk = 0.4
  }

  /** Paints the whole figure one flat colour, for impact frames. */
  flash(ramp: Ramp | null, step = 0) {
    for (const part of [...this.list, ...(this.top?.list ?? [])] as Phaser.GameObjects.Image[]) {
      if (this.shades.includes(part)) continue
      if (ramp) part.setTint(tint(ramp, step)).setTintMode(Phaser.TintModes.FILL)
      else part.clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
    }
  }

  update(delta: number) {
    const s = delta / 1000
    this.clock += s
    if (this.cup) {
      if (this.drunk > 0) {
        // Up the straw it goes.
        const sip = Math.min(this.drunk, s * 0.55)
        this.drunk -= sip
        this.cup.look = { ...this.cup.look, layers: this.cup.look.layers.map((l) => ({ ...l, amount: l.amount * (1 - sip) })) }
        this.cup.repaint()
      }
      this.cup.tick(s)
    }
    const breath = Math.sin(this.clock * 2) > 0.2 ? 1 : 0
    for (const part of [this.head, this.face]) part.y = -HEIGHT + breath
    if (this.talking > 0) {
      this.talking -= s
      if (this.talking <= 0) this.showFace(this.mood)
      return
    }
    if (this.mood !== 'neutral') return
    this.blinkAt -= s
    if (this.blinkAt < 0) this.showFace('blink')
    if (this.blinkAt < -0.12) {
      this.showFace('neutral')
      this.blinkAt = 1.6 + Math.random() * 3
    }
  }

  /** Walks in or out with a small bounce at every step. */
  walkTo(x: number, seconds = 0.9) {
    const from = this.x
    const floor = this.y
    this.setMood('neutral')
    this.tuck(true)
    return new Promise<void>((resolve) =>
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: seconds * 1000,
        ease: 'Sine.inOut',
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 1
          // Four poses to a stride, one pixel higher on every other one.
          const step = Math.floor((Math.abs(x - from) * t) / 17)
          this.stride(step)
          this.setPosition(Math.round(from + (x - from) * t), floor - (step % 2))
        },
        onComplete: () => {
          this.setPosition(x, floor)
          this.tuck(false)
          this.stride(null)
          resolve()
        },
      }),
    )
  }
}
