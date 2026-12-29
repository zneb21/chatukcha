import Phaser from 'phaser'
import type { StageScene } from '../scenes/stage'
import { tint } from './palette'
import { groundTexture } from '../ui/skin'

/** Where the wheels meet the road, and where the tuk-tuk stops: in front of the shop, clear of the door. */
const ROAD = 432
const STOP = 318
const WIDTH = 172

/** The tuk-tuk on the street outside, with its shadow and its headlight. */
export class Ride extends Phaser.GameObjects.Container {
  private car: Phaser.GameObjects.Image
  private beam: Phaser.GameObjects.Graphics
  private rolled = 0

  constructor(
    private stage: StageScene,
    night: boolean,
  ) {
    super(stage, stage.view.left - WIDTH - 20, ROAD)
    this.beam = stage.add.graphics().setVisible(night)
    // Two flat pools of light on the road, drawn row by row so they stay on the pixel grid.
    for (const [half, high, alpha] of [[52, 9, 0.16], [34, 6, 0.2]] as const)
      for (let y = -high; y <= high; y++) {
        const w = Math.round(half * Math.sqrt(1 - (y / (high + 0.5)) ** 2))
        this.beam.fillStyle(tint('mango', 5), alpha).fillRect(WIDTH + 40 - w, y - 8, w * 2, 1)
      }
    const shadow = stage.add.image(4, -20, groundTexture(stage, 156, 18, false)).setOrigin(0)
    this.car = stage.add.image(0, 0, 'title', 'tuktuk-0').setOrigin(0, 1)
    this.add([this.beam, shadow, this.car])
    stage.add.existing(this)
  }

  /** Moves the car to `x`. The wheels turn with the distance, and the engine shakes it a little when it stands. */
  to(x: number, clock: number) {
    const at = Math.round(x)
    const moving = at !== this.x
    this.rolled += Math.abs(at - this.x)
    this.setX(at)
    this.car.setFrame(`tuktuk-${Math.floor(this.rolled / 7) % 2}`).setY(moving ? -(Math.floor(this.rolled / 16) % 2) : -(Math.floor(clock * 5) % 2))
  }

  /** Standing at the door, the driver says hello now and then. */
  wait(clock: number) {
    this.to(STOP, clock)
    if (clock % 6 < 2.6) this.car.setFrame(`hello-${Math.floor(clock * 4) % 2}`)
  }

  /** From the left edge to its stop. `t` runs from 0 to 1. */
  arrive(t: number, clock: number) {
    const from = this.stage.view.left - WIDTH - 20
    this.to(from + (STOP - from) * (1 - (1 - t) ** 2), clock)
  }

  /** An endless round: drive up, wait at the door, drive off. */
  tour(clock: number) {
    const t = clock % 17
    const out = this.stage.view.right + 90
    if (t < 3.2) this.arrive(t / 3.2, clock)
    else if (t < 11) this.wait(clock)
    else if (t < 14) this.to(STOP + (out - STOP) * ((t - 11) / 3) ** 2, clock)
    else this.to(this.stage.view.left - WIDTH - 20, clock)
  }
}
