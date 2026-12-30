import { expect, test } from 'vitest'
import { planDay } from '../core/day'
import { play } from '../core/simulate'
import { newSave } from '../core/progress'
import { asShop, readShop } from './backup'

const save = newSave('Boss', 'Corner', 'cozy')
const file = (change: object) => JSON.stringify({ kind: 'cha-tuk-chak-save', save, today: null, ...change })

test('a saved shop comes back the same', () => {
  expect(readShop(file({}))).toEqual({ save, today: null })
})

test('anything that is not a shop is refused', () => {
  for (const text of ['', 'hello', '{}', 'null', file({ kind: 'something else' }), file({ save: { ...save, recipes: [] } }), file({ save: { ...save, version: 9 } }), file({ save: undefined })]) expect(readShop(text)).toBeNull()
})

test('a damaged shop is not opened', () => {
  for (const value of [undefined, null, {}, { save: { ...save, stats: undefined } }]) expect(asShop(value)).toBeNull()
  expect(asShop({ save, today: null })).toEqual({ save, today: null })
})

test('refuses corrupt nested data before accepting a restore', () => {
  for (const damage of [{ beats: undefined }, { stats: null }, { placed: null }, { board: ['cha-yen', 'lost'] }, { upgrades: { jars: 7 } }, { creation: { name: 'A' } }]) {
    expect(readShop(file({ save: { ...save, ...damage } }))).toBeNull()
  }
  expect(readShop(file({ today: { day: 1, next: 0, visits: [{}] } }))).toBeNull()
})

test('keeps old queues but removes alternatives without a price for the order size', () => {
  const order = planDay(save)[0]!.orders[0]!
  order.wish.size = 'R'
  order.also = ['ruby', 'nom-yen']
  const today = { day: 1, next: 0, visits: [{ look: 'crowd-1', who: null, beat: null, orders: [order] }],
    takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
  const backup = () => file({ save: { ...save, recipes: ['cha-yen', 'ruby', 'nom-yen'] }, today })
  expect(readShop(backup())?.today?.visits[0]?.orders[0]?.also).toEqual(['nom-yen'])
  Object.assign(order.wish, { addon: { toString: null } })
  expect(asShop(JSON.parse(backup()))).toBeNull()
})

test('migrates the old oversized table and refuses a walk-in as a tracked companion', () => {
  const orders = Array(5).fill(planDay(save)[0]!.orders[0]!)
  const company = ['shariya', 'charles', 'tantan', 'miguel', 'uzziah', 'lanz', 'jake', 'bobby']
  const today = { day: 30, visits: [{ look: 'zneb', who: 'zneb', beat: null, orders, company }], next: 0,
    takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
  const backup = () => readShop(file({ save: { ...save, day: 30 }, today }))
  expect(backup()?.today?.visits[0]?.company).toEqual(company.slice(0, 4))
  company[0] = 'crowd-1'
  expect(backup()).toBeNull()
})

test('loads real order queues from opening day through endless weeks', () => {
  for (const day of [1, 2, 7, 14, 25, 30, 40, 41, 42, 65]) {
    const shop = play(90, 0, day - 1).save
    const visits = planDay(shop).map((v) => ({
      look: v.look, who: v.who?.id ?? null, beat: v.beat && v.who ? v.who.story.indexOf(v.beat) : null,
      orders: v.orders, company: v.company,
    }))
    const today = { day, visits, next: 0, takings: { sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' } }
    expect(readShop(file({ save: shop, today })), 'day ' + day).toBeTruthy()
  }
})
