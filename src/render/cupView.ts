import Phaser from 'phaser'
import { CUPS, cupSize, foot, paintCup, type CupLook } from './cup'
import type { Pour } from './drink'
import { Live } from './live'
import { Pixels } from './pixels'
import { pace, upload } from './texture'

let count = 0
/** Seconds between two pictures of a cup that is alive. */
const FRAME = 1 / 31

/** A cup on screen. Its origin is the middle of its base, where it stands on the counter. */
export class CupView extends Phaser.GameObjects.Image {
  private picture: Pixels
  private key: string
  /** Set once the cup is awake: then its drink moves. Cups on a shelf or a card keep still. */
  live: Live | null = null
  private due = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly shape: keyof typeof CUPS,
    public look: CupLook,
  ) {
    const size = cupSize(CUPS[shape])
    const key = `cup-${++count}`
    const picture = new Pixels(size.width, size.height)
    paintCup(picture, CUPS[shape], look)
    upload(scene, key, picture)
    super(scene, x, y, key)
    this.key = key
    this.picture = picture
    this.setOrigin(0.5, (size.height - foot(CUPS[shape])) / size.height)
    scene.add.existing(this)
  }

  /** From now on the drink moves, as long as `tick` is called. */
  wake() {
    this.live ??= new Live(CUPS[this.shape])
    this.live.show(this.look)
    return this
  }

  tick(seconds: number, pour: Pour | null = null) {
    if (!this.live) return
    this.live.step(seconds, pour)
    this.due -= seconds
    if (this.due > 0) return
    this.due = Math.max(-FRAME, this.due) + pace(this.live.calm ? FRAME * 2 : FRAME, seconds)
    this.paint()
  }

  /** Repaints after `look` changes. */
  repaint() {
    if (this.live) {
      this.live.show(this.look)
      this.due = 0
    } else this.paint()
  }

  private paint() {
    paintCup(this.picture, CUPS[this.shape], this.look, this.live)
    upload(this.scene, this.key, this.picture)
  }

  destroy(fromScene?: boolean) {
    this.scene?.textures.remove(this.key)
    super.destroy(fromScene)
  }
}
