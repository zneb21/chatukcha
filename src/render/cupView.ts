import Phaser from 'phaser'
import { CUPS, cupSize, foot, paintCup, type CupLook } from './cup'
import { Pixels } from './pixels'
import { upload } from './texture'

let count = 0

/** A cup on screen. Its origin is the middle of its base, where it stands on the counter. */
export class CupView extends Phaser.GameObjects.Image {
  private picture: Pixels
  private key: string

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

  /** Repaints after `look` changes. */
  repaint() {
    paintCup(this.picture, CUPS[this.shape], this.look)
    upload(this.scene, this.key, this.picture)
  }

  destroy(fromScene?: boolean) {
    this.scene?.textures.remove(this.key)
    super.destroy(fromScene)
  }
}
