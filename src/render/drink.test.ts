import { describe, expect, it } from 'vitest'
import { Drink } from './drink'
import { Pixels } from './pixels'

/** Makes a whole drink the way the loading screen does, and calls `look` after every step. */
function make(look: (drink: Drink, before: { x: number; y: number }[]) => void = () => {}) {
  const drink = new Drink()
  const part = (t: number, from: number, long: number) => Math.max(0, Math.min(1, (t - from) / long))
  for (let f = 0; f < 270; f++) {
    const t = f / 30
    if (f % 5 === 0 && drink.cubes.length < 8) drink.drop((drink.cubes.length % 3) * 12 - 12, (drink.cubes.length % 4) * 8 - 12)
    drink.hold(part(t, 1.5, 2.6) * 0.72, part(t, 4.5, 1.3) * 0.2)
    if (t > 6) drink.straw = { down: 1, x: 9 + Math.sin(t * 10) * (t < 8 ? 15 : 0), z: 5 }
    const before = drink.cubes.map(({ x, y }) => ({ x, y }))
    drink.step(1 / 30, t > 1.4 && t < 4 ? { x: 4, y: 130, width: 8, milk: false } : t > 4.4 && t < 5.7 ? { x: 4, y: 130, width: 6, milk: true } : null)
    look(drink, before)
  }
  return drink
}

describe('the drink on the loading screen', () => {
  it('keeps the ice inside the glass, and never lets a cube jump', () => {
    make((drink, before) =>
      drink.cubes.forEach((c, i) => {
        expect(Math.hypot(c.x, c.z)).toBeLessThan(drink.half(Math.min(c.y, drink.shape.height)))
        expect(c.y).toBeGreaterThan(5)
        if (before[i]) expect(Math.hypot(c.x - before[i].x, c.y - before[i].y)).toBeLessThan(24)
      }),
    )
  })

  it('floats the ice once there is enough tea', () => {
    const drink = make()
    expect(Math.min(...drink.cubes.map((c) => c.y))).toBeGreaterThan(drink.level * 0.3)
    expect(Math.max(...drink.cubes.map((c) => c.y))).toBeLessThan(drink.level + drink.cube)
  })

  it('holds as much milk as was poured', () => {
    const drink = make(({ fluid }) => {
      for (const m of fluid.milk) if (!(m >= -0.001 && m <= 1.001)) throw new Error(`milk is ${m}`)
    })
    expect(drink.fluid.amount()).toBeCloseTo(0.2 * drink.brim, 0)
  })

  it('stirs the milk into one colour', () => {
    const { fluid } = make()
    const middle = [...fluid.milk.slice(fluid.w * 20, fluid.w * 50)]
    expect(Math.max(...middle) - Math.min(...middle)).toBeLessThan(0.3)
  })

  it('never spills out of its picture', () => {
    const drink = make()
    const picture = new Pixels(drink.width, drink.height)
    drink.paint(picture)
    for (let y = 0; y < drink.height; y++) for (const x of [0, drink.width - 1]) expect(picture.filled(x, y)).toBe(false)
  })
})
