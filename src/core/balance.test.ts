import { it, expect } from 'vitest'
import { planDay, remember } from './day'
import { FRIENDS } from '../content/friends'
import { drinkById, MENU } from '../content/menu'
import { goalOf, specialOf, turnWeek } from './endless'
import { play, verdict } from './simulate'
import { bank, sell, type Save } from './progress'
import { asShop } from '../platform/backup'

it('offers specials and attainable goals through 336 weeks of perfect orders', () => {
  const base = play(95, 0, 40).save
  const bright = verdict(100)
  let days = 0
  let weeks = 0
  for (let n = 1; n <= 14; n++) {
    let save: Save = { ...base, name: 'A'.repeat(n), stars: n % 2 ? 0 : 24, recipes: MENU.map(d => d.id),
      board: ['cha-yen', ...MENU.slice(n, n + 13).map(d => d.id)], upgrades: {} }
    for (let d = 0; d < 168; d++) {
      save = turnWeek(save).save
      const visits = planDay(save)
      expect(visits.some(v => FRIENDS.some(f => v.look === f.id))).toBe(true)
      expect(visits.some(v => v.orders.some(o => o.wish.drinkId === specialOf(save)))).toBe(true)
      for (const v of visits) {
        for (const { wish } of v.orders) {
          const drink = drinkById(wish.drinkId)
          save = bank(save, drink.id, sell(save, drink, wish.size, wish.addon, bright, 1, 0), bright)
        }
        if (v.who) save = remember(save, [v.look, ...(v.company ?? [])], true)
      }
      const goal = goalOf(save)!
      if (goal.daysLeft === 1) {
        expect(goal.done, JSON.stringify([save.day, n, goal])).toBe(goal.target)
        weeks++
      }
      expect(asShop({ save, today: null })).toBeTruthy()
      save = { ...save, day: save.day + 1 }
      days++
    }
  }
  expect([days, weeks]).toEqual([2352, 336])
}, 30000)
