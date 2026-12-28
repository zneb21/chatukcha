import Phaser from 'phaser'

/** Pictures are painted on a 704 by 448 sheet. Its bottom edge sits on the bottom of the screen. */
export const ART_WIDTH = 704
export const ART_HEIGHT = 448

/** The part of the sheet the screen shows, in sheet coordinates. */
export interface View {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
  cx: number
}

/** Where a finger is, in sheet coordinates. Phaser keeps one `worldX` for all scenes, so whichever scene looked last decides what it says. */
export const fingerAt = (scene: Phaser.Scene, { x, y }: Phaser.Input.Pointer) => ({ x: x + scene.cameras.main.scrollX, y: y + scene.cameras.main.scrollY })

/** A scene that works in sheet coordinates on every screen size. */
export class StageScene extends Phaser.Scene {
  view!: View

  init() {
    this.frame()
    const resized = () => {
      this.frame()
      this.layout()
    }
    this.scale.on('resize', resized)
    this.events.once('shutdown', () => this.scale.off('resize', resized))
    document.documentElement.dataset.scene = this.scene.key.toLowerCase()
  }

  private frame() {
    const { width, height } = this.scale
    const left = Math.round((ART_WIDTH - width) / 2)
    const top = ART_HEIGHT - height
    this.view = { left, right: left + width, top, bottom: ART_HEIGHT, width, height, cx: ART_WIDTH / 2 }
    this.cameras.main.setScroll(left, top)
  }

  /** Called after the window changes size. Most screens simply rebuild themselves. */
  protected layout() {
    this.scene.restart(this.scene.settings.data)
  }

  /** Promises make conversations read from top to bottom. */
  wait(ms: number) {
    return new Promise<void>((resolve) => this.time.delayedCall(ms, resolve))
  }

  move(config: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((resolve) => this.tweens.add({ ...config, onComplete: () => resolve() }))
  }

  /** Changes scene behind a curtain of kanok flames. */
  goTo(key: string, data?: object) {
    if (this.leaving) return
    this.leaving = true
    this.input.enabled = false
    this.scene.launch('Curtain', { from: this.scene.key, to: key, data })
  }
  private leaving = false

  protected fresh() {
    this.leaving = false
    this.input.enabled = true
  }
}
