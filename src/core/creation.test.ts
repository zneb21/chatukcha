import { afterEach, describe, expect, it } from 'vitest'
import { drinkById, MENU, MINE, useCreation } from '../content/menu'
import { CHOICES, create, flavoursFor, foamsFor, insidesFor, recall, toDrink, type Creation } from './creation'
import { GOAL_REWARD, goalOf, specialOf, turnWeek } from './endless'
import { planDay } from './day'
import { BOARD_SIZE, buyRecipe, newSave, type Save } from './progress'
import { idealCup, judge } from './scoring'

const late = (day: number): Save => ({ ...newSave('A', 'B', 'standard'), day, money: 9999, recipes: MENU.map((d) => d.id), board: MENU.slice(0, BOARD_SIZE).map((d) => d.id) })
const mine: Creation = { name: 'Velvet Parade', base: 'thai', flavour: 'cocoa', inside: 'oreo', foam: 'seasalt', top: 'sugar' }
afterEach(() => void useCreation(null))

describe('the festival drink', () => {
  it('can be made perfectly whatever is chosen', () => {
    for (const base of CHOICES.base)
      for (const flavour of [null, ...flavoursFor(base)])
        for (const inside of [null, ...insidesFor(base)])
          for (const foam of [null, ...foamsFor(base)])
            for (const top of [null, ...CHOICES.tops]) {
              const drink = toDrink({ name: 'X', base, flavour, inside, foam, top })
              const wish = { drinkId: drink.id, size: 'L', sugar: 'signature', ice: 'regular' } as const
              expect(judge(drink, wish, idealCup(drink, wish)).score).toBeGreaterThanOrEqual(98)
            }
  })

  it('joins a full board without pushing Cha Yen off, and people ask for it', () => {
    const save = create(late(40), mine)
    recall(save)
    expect(save.board).toHaveLength(BOARD_SIZE)
    expect(save.board).toContain('cha-yen')
    expect(drinkById(MINE).name).toBe('Velvet Parade')
    expect(planDay(save).flatMap((v) => v.orders).filter((o) => o.wish.drinkId === MINE).length).toBeGreaterThanOrEqual(3)
  })
})

it('a recipe bought with a full board replaces something other than Cha Yen', () => {
  const save = { ...late(40), recipes: MENU.slice(0, BOARD_SIZE).map((d) => d.id) }
  const next = buyRecipe(save, 'pistachio-knafeh')!
  expect(next.board).toHaveLength(BOARD_SIZE)
  expect(next.board).toContain('cha-yen')
})

describe('after the festival', () => {
  it('has a special each day and none before', () => {
    expect(specialOf(late(40))).toBeNull()
    expect(late(41).board).toContain(specialOf(late(41)))
  })

  it('pays once for a goal met within its week', () => {
    let { save } = turnWeek(late(41))
    expect(goalOf(save)?.done).toBe(0)
    save = { ...save, day: 48, stats: { ...save.stats, bright: 60 } }
    const paid = turnWeek(save)
    expect(paid.reward).toBe(GOAL_REWARD)
    expect(turnWeek(paid.save).reward).toBe(0)
  })
})
