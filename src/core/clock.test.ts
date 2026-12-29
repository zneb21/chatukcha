import { describe, expect, it } from 'vitest'
import { DECOR_ORDER } from '../content/decor'
import { clockText, minutesAt, seating } from './clock'

const ALL = [0, 1, 2, 3, 4, 5, 6, 7]

describe('the clock', () => {
  it('runs from opening to closing time, ten minutes at a time', () => {
    expect(clockText(minutesAt(0, 10))).toBe('10:00 AM')
    expect(clockText(minutesAt(5, 20))).toBe('1:00 PM')
    expect(clockText(minutesAt(0, 10, 0.2))).toBe('10:10 AM')
    expect(clockText(minutesAt(10, 10))).toBe('10:00 PM')
  })

  it('never goes back', () => {
    let last = 0
    for (let served = 0; served < 12; served++) for (const part of [0, 0.4, 0.8]) {
      const now = minutesAt(served, 12, part)
      expect(now).toBeGreaterThanOrEqual(last)
      last = now
    }
  })
})

describe('the seats', () => {
  it('are empty until somebody is served', () => {
    expect(seating([], ALL).size).toBe(0)
    expect([...seating([['bea']], ALL).values()]).toEqual(['bea'])
  })

  it('give a pair one table', () => {
    expect([...seating([['bea', 'tan']], ALL).keys()].sort()).toEqual([0, 1])
  })

  it('never hold one person twice, and only use furniture that is there', () => {
    const parties = Array.from({ length: 30 }, (_, i) => (i % 7 ? [`c${i % 9}`] : [`c${i % 9}`, `d${i}`, `e${i}`]))
    for (let n = 0; n <= parties.length; n++) for (const seats of [ALL, [2, 6], []]) {
      const sitting = seating(parties.slice(0, n), seats)
      expect(new Set(sitting.values()).size).toBe(sitting.size)
      for (const seat of sitting.keys()) expect(seats).toContain(seat)
      // Whoever was served last always finds a place.
      if (n && seats.length) expect([...sitting.values()]).toContain(parties[n - 1]![0])
    }
  })

  it('at the tables are drawn in front of the stools at the window', () => {
    for (const slot of ['bench', 'chairs', 'tables']) expect(DECOR_ORDER.indexOf('stools')).toBeLessThan(DECOR_ORDER.indexOf(slot))
  })

  it('copes with a party larger than the shop', () => {
    expect(seating([['a'], ['b', 'c', 'd', 'e']], [2, 6]).size).toBe(2)
  })
})
