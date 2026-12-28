import { describe, expect, it } from 'vitest'
import { Blend, BLEND, Pull, Shake, Whisk } from './techniques'

const STEP = 1 / 60

/** Moves up and down like a hand, taking `seconds` for each pull. */
function pull(seconds: number, reach = 1, steadiness = 1) {
  const p = new Pull(steadiness)
  let spills = 0
  for (let t = 0; !p.done && t < 60; t += STEP) if (p.move((reach * (1 - Math.cos((t / seconds) * Math.PI * 2))) / 2, STEP)?.kind === 'spilled') spills++
  return { quality: p.quality, spills, done: p.done }
}

describe('pulling', () => {
  it('rewards tall, calm pulls', () => {
    expect(pull(1.6)).toEqual({ quality: 1, spills: 0, done: true })
  })
  it('gives less froth for short pulls', () => {
    expect(pull(1.2, 0.6).quality).toBeLessThan(0.6)
  })
  it('spills when rushed, and better pitchers help', () => {
    expect(pull(0.4).spills).toBeGreaterThan(0)
    expect(pull(0.5, 1, 0.34).quality).toBeGreaterThan(pull(0.5, 1, 1).quality)
  })
  it('does not count a pitcher that never leaves the bench', () => {
    expect(pull(1, 0.3).done).toBe(false)
  })
})

it('shaking: an even beat beats a messy one', () => {
  const run = (gap: (i: number) => number) => {
    const s = new Shake()
    let t = 0
    let next = 0
    let side = 1
    for (let i = 0; !s.done && i < 4000; i++) {
      t += STEP
      if (t > next) {
        side = -side
        next = t + gap(i)
      }
      s.move(side * 0.8, STEP)
    }
    return s.quality
  }
  expect(run(() => 0.25)).toBeGreaterThan(0.92)
  expect(run((i) => (i % 3 ? 0.12 : 0.8))).toBeLessThan(0.75)
})

it('whisking: steady circles make foam', () => {
  const w = new Whisk()
  for (let a = 0; !w.done; a += Math.PI * 2 * 2 * STEP) w.move(a, STEP)
  expect(w.quality).toBe(1)
})

it('blending: letting go in time is perfect, forgetting is not', () => {
  const run = (until: number) => {
    const b = new Blend()
    while (b.time < until && !b.done) b.hold(STEP)
    b.release()
    return b.quality
  }
  expect(run((BLEND.from + BLEND.to) / 2)).toBe(1)
  expect(run(0.4)).toBeLessThan(0.3)
  expect(run(5)).toBeLessThan(0.5)
})
