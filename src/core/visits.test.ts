import { expect, it } from 'vitest'
import { FRIENDS } from '../content/friends'
import { create, recall } from './creation'
import { MENU, MINE } from '../content/menu'
import { allCharacters, planDay, remember, customersFor, usualReaction } from './day'
import { featured, goalOf, specialOf, turnWeek } from './endless'
import { newSave } from './progress'
import { play } from './simulate'

it('gives every returning regular a distinct reaction for remembering their own usual', () => {
  const fresh = newSave('Boss', 'Corner', 'cozy')
  const lines = new Set<string>()
  for (const who of allCharacters()) {
    const usual = who.usual
    const again = remember(fresh, [who.id], true)
    expect(usualReaction(fresh, who, usual, usual, true, 0)).toBeNull()
    expect(usualReaction(again, who, usual, usual, false, 0)).toBeNull()
    expect(usualReaction(again, who, usual, usual, true, 1)).toBeNull()
    expect(usualReaction(again, who, usual, 'other', true, 0)).toBeNull()
    expect(usualReaction(again, who, 'other', usual, true, 0)).toBeNull()
    const reaction = usualReaction(again, who, usual, usual, true, 0)
    expect(reaction).toBeTruthy()
    lines.add(reaction!)
  }
  expect(lines.size).toBe(24)
})

it('introduces all eight friends, rotates visits and counts everyone at the table', () => {
  let save = newSave('Zneb', 'Corner', 'cozy')
  expect(FRIENDS).toHaveLength(8)
  let parties = 0
  for (let day = 1; day <= 40; day++) {
    save.day = day
    const lineup = planDay(save)
    const looks = lineup.flatMap((v) => [v.look, ...(v.company ?? [])])
    expect(looks.length).toBe(new Set(looks).size)
    expect(lineup).toHaveLength(customersFor(save))
    expect(FRIENDS.some((f) => looks.includes(f.id))).toBe(true)
    for (const v of lineup) {
      if (v.beat) save.beats[v.look] = (save.beats[v.look] ?? 0) + 1
      if (v.who) save = remember(save, [v.look, ...(v.company ?? [])], true)
      if (v.company) {
        parties++
        expect(v.company.length + 1).toBe(v.orders.length)
        save.lessons.push('table')
      }
    }
    if (day === 6) expect(FRIENDS.every((f) => save.customers?.[f.id])).toBe(true)
  }
  expect(parties).toBe(1)
})

it('offers the daily special and enough chances to complete a weekly drink goal', () => {
  let save = { ...play(90, 8).save, stars: 24, recipes: MENU.map((d) => d.id) }
  for (let day = 41; day < 41 + 7 * 8; day++) {
    save = { ...turnWeek({ ...save, day }).save, stars: 24 }
    const orders = planDay(save).flatMap((v) => v.orders)
    expect(orders.some((o) => o.wish.drinkId === specialOf(save))).toBe(true)
    for (const o of orders) for (const id of o.also) expect(MENU.find((d) => d.id === id)?.prices[o.wish.size]).toBeTruthy()
    const goal = goalOf(save)!
    if (goal.text.startsWith('Serve') && goal.daysLeft === 7) {
      expect(orders.filter((o) => featured(save).includes(o.wish.drinkId)).length).toBeGreaterThanOrEqual(Math.ceil(goal.target / 7))
    }
  }
})

it('occasionally adds a lucky ticket and brings the house drink back for a reunion', () => {
  const early = newSave('Tea', 'Corner', 'standard')
  expect(planDay(early).flatMap(v => v.orders).some(o => o.event)).toBe(false)
  expect(planDay({ ...early, day: 7 }).flatMap(v => v.orders).filter(o => o.event === 'lucky')).toHaveLength(1)
  const late = create(play(90, 0, 41).save, { name: 'Bright', base: 'thai', flavour: null, foam: null, inside: null, top: null })
  recall(late)
  try {
    const party = planDay(late).find(v => v.orders.some(o => o.event === 'festival'))
    expect(party?.orders[1]).toMatchObject({ event: 'festival', wish: { drinkId: MINE } })
  } finally {
    recall(null)
  }
})
