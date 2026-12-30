import { expect, it } from 'vitest'
import { newSave } from '../core/progress'
import { planDay } from '../core/day'
import { asShop } from '../platform/backup'
import type { Today } from './session'
import { settleCup } from './payment'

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
