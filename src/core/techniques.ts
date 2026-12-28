import { PULLS } from './bench'

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)

/** Something the pull reports back, so the scene can answer with sound and light. */
export type PullEvent = { kind: 'pulled'; quality: number; count: number } | { kind: 'spilled' }

/**
 * Pulling tea. The upper pitcher goes up and comes back down; height makes froth.
 * Moving too fast makes the ribbon wobble, and too much wobble spills a little.
 */
export class Pull {
  height = 0
  wobble = 0
  readonly pulls: number[] = []
  private peak = 0
  private spills = 0

  /** `steadiness` below 1 comes from better pitchers. */
  constructor(private steadiness = 1) {}

  move(height: number, seconds: number): PullEvent | null {
    if (this.done || seconds <= 0) return null
    height = clamp(height)
    const speed = Math.abs(height - this.height) / seconds
    this.height = height
    this.wobble = Math.max(0, this.wobble + (Math.max(0, speed - 2.4) * 0.9 * this.steadiness - (speed < 2.4 ? 1.6 : 0)) * seconds)
    this.peak = Math.max(this.peak, height)
    if (this.wobble > 1) {
      this.wobble = 0.35
      this.spills++
      return { kind: 'spilled' }
    }
    if (height > 0.22 || this.peak < 0.5) return null
    const quality = clamp(clamp((this.peak - 0.4) / 0.45) - this.spills * 0.3, 0.15)
    this.pulls.push(quality)
    this.peak = 0
    this.spills = 0
    return { kind: 'pulled', quality, count: this.pulls.length }
  }

  get done() {
    return this.pulls.length >= PULLS
  }
  get progress() {
    return this.pulls.length / PULLS
  }
  get quality() {
    return mean(this.pulls)
  }
}

export const SHAKES = 10

/** Shaking in time. Every change of direction is a beat, and an even beat makes the best foam. */
export class Shake {
  readonly beats: number[] = []
  private turn = 0
  private direction = 0
  private clock = 0
  private last = 0

  constructor(private ease = 1) {}

  /** `at` is the position from -1 to 1. Returns the quality of a new beat, or null. */
  move(at: number, seconds: number): number | null {
    if (this.done) return null
    this.clock += seconds
    const direction = Math.sign(at - this.turn)
    if (direction === this.direction || direction === 0) {
      if (direction !== 0) this.turn = at
      return null
    }
    // A tremble is not a shake: the hand has to travel back a fair way.
    if (Math.abs(at - this.turn) < 0.3) return null
    this.direction = direction
    this.turn = at
    const gap = this.clock
    this.clock = 0
    // The first beat starts from rest, so only the second one sets the pace.
    if (this.beats.length === 0) {
      this.beats.push(1)
      return 1
    }
    const first = this.last === 0
    const off = first ? 0 : Math.abs(gap - this.last) / this.last
    const slow = Math.max(0, gap - 0.55)
    this.last = first ? gap : this.last * 0.5 + gap * 0.5
    const quality = clamp(1.2 - off / (0.9 * this.ease) - slow, 0.2)
    this.beats.push(quality)
    return quality
  }

  get done() {
    return this.beats.length >= SHAKES
  }
  get progress() {
    return this.beats.length / SHAKES
  }
  get quality() {
    return mean(this.beats)
  }
}

export const TURNS = 7

/** Whisking in circles. A lively, steady speed makes fine foam. */
export class Whisk {
  turned = 0
  private good = 0
  private angle: number | null = null

  constructor(private ease = 1) {}

  move(angle: number, seconds: number) {
    if (this.done || seconds <= 0) return
    if (this.angle !== null) {
      const step = Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle))
      const turns = Math.abs(step) / (Math.PI * 2)
      const speed = turns / seconds
      this.turned += turns
      if (speed > 0.8 / this.ease && speed < 4.5 * this.ease) this.good += turns
      else this.good += turns * 0.45
    }
    this.angle = angle
  }

  lift() {
    this.angle = null
  }

  get done() {
    return this.turned >= TURNS
  }
  get progress() {
    return clamp(this.turned / TURNS)
  }
  get quality() {
    return this.turned ? clamp((this.good / this.turned) * 1.08) : 0
  }
}

export const BLEND = { from: 0.74, to: 0.92, seconds: 3.2 }

/** Blending: hold, then let go while the texture is smooth. */
export class Blend {
  time = 0
  done = false

  hold(seconds: number) {
    if (!this.done) this.time += seconds / BLEND.seconds
    if (this.time >= 1.25) this.done = true
  }

  release() {
    if (this.time > 0.3) this.done = true
  }

  get progress() {
    return clamp(this.time)
  }
  get quality() {
    if (this.time >= BLEND.from && this.time <= BLEND.to) return 1
    const off = this.time < BLEND.from ? BLEND.from - this.time : this.time - BLEND.to
    return clamp(1 - off * 2.4, 0.2)
  }
}
