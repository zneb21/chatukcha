import { describe, expect, it } from 'vitest'
import { CUPS, cupSize, paintCup, type CupLook } from './cup'
import { Live } from './live'
import { Pixels } from './pixels'

const tea = (amount: number) => ({ ramp: 'cha' as const, tone: 2.3, amount })
const milk = (amount: number) => ({ ramp: 'white' as const, tone: 2.2, amount })
const run = (live: Live, seconds: number, each: () => void = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    live.step(1 / 30, null)
    each()
  }
}
const picture = (shape: keyof typeof CUPS, look: CupLook, live: Live) => {
  const { width, height } = cupSize(CUPS[shape])
  const out = new Pixels(width, height)
  paintCup(out, CUPS[shape], look, live)
  return out
}

describe('a drink in the shop', () => {
  it.each(['R', 'L', 'T', 'giant', 'smallR'] as const)('drops ice into the %s cup without a jump, and keeps it inside', (shape) => {
    const live = new Live(CUPS[shape])
    live.show({ layers: [tea(0.6)] })
    live.show({ layers: [tea(0.6)], ice: 6 })
    let before = live.cubes.map(({ x, y }) => ({ x, y }))
    run(live, 4, () => {
      live.cubes.forEach((c, i) => {
        expect(Math.hypot(c.x, c.z)).toBeLessThan(live.half(Math.max(0, Math.min(c.y, CUPS[shape].height))))
        if (before[i]) expect(Math.hypot(c.x - before[i].x, c.y - before[i].y)).toBeLessThan(24)
      })
      before = live.cubes.map(({ x, y }) => ({ x, y }))
    })
    expect(live.cubes).toHaveLength(6)
  })

  it('takes ice out again, and never adds more than the rules say', () => {
    const live = new Live(CUPS.L)
    live.show({ layers: [], ice: 0 })
    for (const ice of [3, 6, 6, 0, 3]) {
      live.show({ layers: [], ice })
      run(live, 1.5)
      expect(live.cubes).toHaveLength(ice)
    }
  })

  it('fills to the height the rules give', () => {
    const live = new Live(CUPS.L)
    for (let i = 0; i <= 40; i++) {
      live.show({ layers: [milk(0.3), ...(i ? [tea(i / 100)] : [])] })
      live.step(1 / 30, { x: 0, y: 110, width: 7, milk: false })
      expect(live.level).toBeCloseTo((0.3 + i / 100) * live.brim, 5)
    }
  })

  it('settles into the layers that were poured', () => {
    const live = new Live(CUPS.L)
    const look = { layers: [milk(0.3), tea(0.5)] }
    live.show({ layers: [milk(0.3)] })
    live.show(look)
    run(live, 7)
    const { fluid } = live
    const row = (y: number) => [...fluid.milk.slice(y * fluid.w, (y + 1) * fluid.w)].reduce((a, b) => a + b, 0) / fluid.w
    expect(row(5)).toBeLessThan(0.15)
    expect(row(fluid.rows - 6)).toBeGreaterThan(0.85)
  })

  it('lets pearls sink before they count as lying on the floor', () => {
    const live = new Live(CUPS.L)
    live.show({ layers: [] })
    live.show({ layers: [], bottom: [{ kind: 'pearls', scoops: 1 }] })
    expect(live.bottom ?? []).toEqual([])
    run(live, 2)
    expect(live.bottom).toEqual([{ kind: 'pearls', scoops: 1 }])
  })

  it('never paints over the edge of its picture', () => {
    const live = new Live(CUPS.R)
    const look = { layers: [tea(0.9)], ice: 6 }
    live.show(look)
    live.jolt(1.6)
    run(live, 1, () => {
      const out = picture('R', look, live)
      for (let y = 0; y < out.height; y++) for (const x of [0, out.width - 1]) expect(out.filled(x, y)).toBe(false)
    })
  })
})
