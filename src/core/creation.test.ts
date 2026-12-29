import { afterEach, describe, expect, it } from 'vitest'
import { drinkById, MENU, MINE, useCreation } from '../content/menu'
import { CHOICES, create, flavoursFor, foamsFor, insidesFor, recall, toDrink, type Creation } from './creation'
import { goalOf, photoDue, rewardFor, specialOf, starsOf, THEMES, themeOf, turnWeek } from './endless'
import { play } from './simulate'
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

  it('gives one star and pays once for a goal met within its week', () => {
    let { save } = turnWeek(late(41))
    expect(goalOf(save)?.done).toBe(0)
    save = { ...save, day: 48, week: { ...save.week!, featured: 99 }, stats: { ...save.stats, bright: 90, tips: 9000 } }
    const paid = turnWeek(save)
    expect(paid.reward).toBe(rewardFor(0))
    expect(starsOf(paid.save)).toBe(1)
    expect(turnWeek(paid.save).reward).toBe(0)
  })

  it('goes on after a missed goal without taking anything away', () => {
    const { save } = turnWeek(late(41))
    const next = turnWeek({ ...save, day: 48 })
    expect([next.reward, starsOf(next.save), next.save.money]).toEqual([0, 0, save.money])
  })

  it('reads a week saved before there were themes', () => {
    const old = { ...late(43), week: { from: 41, served: 0, bright: 0, tips: 0 } }
    expect(turnWeek(old).save).toBe(old)
    expect(themeOf(old)).toBeNull()
    expect(goalOf(old)?.target).toBeGreaterThan(0)
    expect(planDay(old).length).toBe(14)
  })

  it('takes a photograph after the festival and then every four weeks', () => {
    const save = late(41)
    expect(photoDue(save)).toBe('ending')
    const taken = { ...save, lessons: ['ending'] }
    expect(photoDue({ ...taken, day: 68 })).toBeNull()
    expect(photoDue({ ...taken, day: 69 })).toBe('photo-1')
  })

  it('stays playable for a year, for good players and careful beginners', () => {
    const [good, fair] = [play(94, 8, 365), play(80, 18, 365)]
    for (const { save, themes } of [good, fair]) {
      expect(save.day).toBe(366)
      expect(new Set(themes).size).toBe(THEMES.length)
      themes.forEach((theme, i) => i && expect(theme).not.toBe(themes[i - 1]))
    }
    expect(good.missed).toBeLessThan(5)
    expect(starsOf(fair.save)).toBeGreaterThan(8)
    expect(starsOf(good.save)).toBeGreaterThan(starsOf(fair.save))
  })
})
