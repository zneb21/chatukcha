import { expect, it } from 'vitest'
import { newSave } from '../core/progress'
import { characterById, dueBeat, planDay } from '../core/day'
import { asShop } from '../platform/backup'
import type { Today } from './session'
import { drinkById } from '../content/menu'
import { recordSale, settleCup } from './payment'

it('resumes at the next unpaid cup and only awards story progress after a successful visit', () => {
  const save = newSave('Tea', 'Corner', 'standard')
  const order = planDay(save)[0]!.orders[0]!
  const today: Today = { day: 1, next: 0, visits: [{ look: 'pnok', who: 'pnok', beat: 0, orders: [order, order] }],
    takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
  const partial = settleCup(save, today, true)
  const restored = asShop(structuredClone({ save: partial, today }))!
  expect(restored.today).toMatchObject({ next: 0, cup: 1, good: 1 })
  const failed = settleCup(partial, structuredClone(today), false)
  expect(failed.beats.pnok).toBeUndefined()
  const done = settleCup(restored.save, restored.today!, true)
  expect(done.day).toBe(2)
  expect(done.beats.pnok).toBe(1)
  expect(done.customers?.pnok?.visits).toBe(1)
  expect(restored.today?.next).toBe(1)
})

it('saves the event tip, bright cup and daily recap together before the reaction plays', () => {
  const save = newSave('Tea', 'Corner', 'standard')
  const order = planDay(save)[0]!.orders[0]!
  const drink = drinkById(order.wish.drinkId)
  const serve = (event?: 'lucky' | 'festival', bright = true) => {
    const request = { ...order, ...(event ? { event } : {}) }
    const today: Today = { day: 1, next: 0, visits: [{ look: 'crowd-1', who: null, beat: null, orders: [request] }],
      takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
    const paid = recordSale(save, today, request, drink, { mood: bright ? 'bright' : 'happy', score: bright ? 100 : 80, flaw: null }, 1, 0)
    const restored = asShop(structuredClone({ save: paid.save, today }))!
    expect(restored.today?.takings).toMatchObject({ tips: paid.sale.tip, served: 1, bright: Number(bright), bestDrink: drink.id })
    expect(restored.save.stats).toMatchObject({ tips: paid.sale.tip, served: 1, bright: Number(bright) })
    return restored.save.money
  }
  expect(serve('festival')).toBe(serve() + 100)
  expect(serve('lucky')).toBe(serve() + 50)
  expect(serve('festival', false)).toBe(serve(undefined, false))
})

it('credits the actual alternative drink at its own price and records only its score', () => {
  const save = { ...newSave('Tea', 'Corner', 'cozy'), recipes: ['cha-yen', 'royal-tiger', 'signature'] }
  const order = planDay(save)[0]!.orders[0]!
  order.wish = { drinkId: 'royal-tiger', size: 'L', sugar: 'signature', ice: 'regular' }
  order.also = ['signature']
  const today: Today = { day: 1, next: 0, visits: [{ look: 'crowd-1', who: null, beat: null, orders: [order] }],
    takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
  const paid = recordSale(save, today, order, drinkById('signature'), { score: 98, mood: 'bright', flaw: null }, 1, 0)
  expect(drinkById(order.wish.drinkId).prices.L).toBe(160)
  expect(paid.sale.price).toBe(105)
  expect(paid.save.stats.best).toEqual({ signature: 98 })
  expect(today.takings).toMatchObject({ sales: 105, bestDrink: 'signature', bestScore: 98 })
})

it('withholds the story gift on failure and only grants it on a successful retry', () => {
  const save = { ...newSave('Tea', 'Corner', 'standard'), day: 7, beats: { pnok: 1 }, recipes: ['cha-yen', 'cha-khiao'] }
  const who = characterById('pnok')!
  const order = planDay(save)[0]!.orders[0]!
  order.wish.drinkId = 'cha-khiao'
  const today: Today = { day: 7, next: 0, visits: [{ look: 'pnok', who: 'pnok', beat: 1, orders: [order] }],
    takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
  const failed = settleCup(save, structuredClone(today), false)
  expect(failed.beats.pnok).toBe(1)
  expect(failed.decor).not.toContain('window:herbs')
  expect(dueBeat(failed, who)?.gift).toBe('window:herbs')
  const retry = settleCup(failed, { ...today, day: 8 }, true)
  expect(retry.beats.pnok).toBe(2)
  expect(retry.decor).toContain('window:herbs')
})
