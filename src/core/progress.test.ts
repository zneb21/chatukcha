import { describe, expect, it } from 'vitest'
import { CAST } from '../content/cast'
import { DECOR } from '../content/decor'
import { REMARKS } from '../content/remarks'
import { ADDONS, drinkById, MENU } from '../content/menu'
import { UPGRADES } from '../content/upgrades'
import { customersOn, planDay } from './day'
import { bank, BOARD_SIZE, buyDecor, buyRecipe, buyUpgrade, equipment, newSave, patienceFor, place, receiveGift, recipePrice, recipesForSale, sell, toggleBoard, upgradesForSale, type Save } from './progress'
import { moodFor, type Verdict } from './scoring'
import { Random } from './random'

const verdict = (score: number): Verdict => ({ score, mood: moodFor(score), flaw: null })

/** Plays all forty days the way a person of a given skill would. */
function play(average: number, spread: number) {
  const random = new Random(average)
  let save: Save = newSave('Test', 'Shop', 'standard')
  let latest = 0
  let drySpell = 0
  let longestDry = 0
  const log: number[] = []
  while (save.day <= 40) {
    const before = save.money
    for (const { who, beat, orders } of planDay(save)) {
      for (const { wish } of orders) {
        const drink = drinkById(wish.drinkId)
        const v = verdict(Math.max(0, Math.min(100, average + (random.next() - 0.5) * 2 * spread)))
        save = bank(save, drink.id, sell(save, drink, wish.size, wish.addon, v, 0.7, 0), v)
      }
      if (who && beat) {
        save = { ...save, beats: { ...save.beats, [who.id]: (save.beats[who.id] ?? 0) + 1 } }
        if (beat.gift) save = receiveGift(save, beat.gift)
      }
    }
    log.push(save.money - before)
    save = { ...save, day: save.day + 1 }
    let bought = false
    const spend = (next: Save | null) => {
      if (next) {
        save = next
        bought = true
      }
    }
    for (const d of recipesForSale(save)) spend(buyRecipe(save, d.id))
    for (const u of upgradesForSale(save)) spend(buyUpgrade(save, u.id))
    for (const d of DECOR) if (d.day <= save.day && !save.decor.includes(d.id) && !save.placed[d.slot]) spend(buyDecor(save, d))
    // With the basics covered, spare money goes into other styles, one a day.
    const style = DECOR.find((d) => d.day <= save.day && !save.decor.includes(d.id) && d.price < save.money * 0.7)
    if (style) spend(buyDecor(save, style))
    for (const id of save.recipes) latest = Math.max(latest, 0, id in save.stats.best ? 0 : save.day - drinkById(id).day)
    drySpell = bought ? 0 : drySpell + 1
    longestDry = Math.max(longestDry, drySpell)
  }
  return { save, log, latest, longestDry }
}

describe('forty days', () => {
  it('lets an average player buy everything that matters, with something new at least every three days', () => {
    const { save, longestDry } = play(82, 14)
    expect(save.recipes).toHaveLength(MENU.length)
    expect(longestDry).toBeLessThanOrEqual(3)
    expect(new Set(save.decor.map((d) => d.split(':')[0])).size).toBeGreaterThanOrEqual(14)
  })

  it('never strands a weak player', () => {
    const { save, log } = play(58, 16)
    expect(Math.min(...log)).toBeGreaterThan(0)
    expect(save.recipes.length).toBeGreaterThan(25)
  })

  it('still leaves an expert something to want', () => {
    const { save } = play(96, 5)
    expect(save.decor.length).toBeLessThan(DECOR.length)
  })

  it('shows every story beat by the last night', () => {
    const { save } = play(90, 8)
    const unfinished = CAST.filter((c) => (save.beats[c.id] ?? 0) < c.story.length).map((c) => `${c.name} ${save.beats[c.id] ?? 0}/${c.story.length}`)
    expect(unfinished).toEqual([])
  })
})

describe('planDay', () => {
  const rich = (day: number): Save => ({ ...newSave('A', 'B', 'standard'), day, recipes: MENU.filter((d) => d.day < day).map((d) => d.id), board: MENU.filter((d) => d.day < day).slice(-BOARD_SIZE).map((d) => d.id) })

  it('grows from 6 to 14 customers', () => {
    expect(customersOn(1)).toBe(6)
    expect(customersOn(40)).toBe(14)
    for (const day of [2, 9, 20, 40]) expect(planDay(rich(day))).toHaveLength(customersOn(day))
  })

  it('opens with the six people who teach the game', () => {
    expect(planDay(newSave('A', 'B', 'cozy')).map((v) => v.look)).toEqual(['pnok', 'remy', 'jonjon', 'kiko', 'tan', 'bea'])
  })

  it('is the same every time for the same save', () => {
    expect(planDay(rich(17))).toEqual(planDay(rich(17)))
  })

  it('only asks for things the shop can make', () => {
    for (let day = 2; day <= 60; day++) {
      const save = rich(day)
      for (const { orders } of planDay(save))
        for (const { wish, also } of orders) {
          expect(save.recipes).toContain(wish.drinkId)
          expect(drinkById(wish.drinkId).prices[wish.size]).toBeGreaterThan(0)
          for (const id of also) expect(save.recipes).toContain(id)
          if (wish.addon) expect(ADDONS[wish.addon].day).toBeLessThanOrEqual(day)
        }
    }
  })
})

describe('content', () => {
  it('has the whole menu with sensible prices and unique words', () => {
    expect(MENU).toHaveLength(39)
    const hints = MENU.flatMap((d) => Object.values(d.hints))
    expect(new Set(hints).size).toBe(hints.length)
    for (const d of MENU) for (const price of Object.values(d.prices)) expect(price).toBeGreaterThanOrEqual(95)
  })

  it('keeps stories in order and gifts real', () => {
    for (const c of CAST) {
      drinkById(c.usual)
      expect(c.story.map((b) => b.day)).toEqual(c.story.map((b) => b.day).toSorted((a, b) => a - b))
      for (const b of c.story) {
        if (b.drink) expect(drinkById(b.drink).day, `${c.name} day ${b.day}`).toBeLessThanOrEqual(b.day)
        if (b.gift) expect(DECOR.map((d) => d.id)).toContain(b.gift)
      }
    }
  })

  it('has a tip for every mistake', () => {
    for (const { says, tip } of Object.values(REMARKS)) expect(says.length > 0 && tip.length > 0).toBe(true)
  })
})

describe('shopping', () => {
  const rich = { ...newSave('A', 'B', 'standard'), money: 99999, day: 40 }

  it('takes the price and never goes below zero', () => {
    const poor = { ...rich, money: 10 }
    expect(buyRecipe(poor, 'nom-yen')).toBeNull()
    expect(buyRecipe(rich, 'nom-yen')!.money).toBe(99999 - recipePrice(drinkById('nom-yen')))
    const sale = sell(poor, drinkById('cha-yen'), 'R', undefined, verdict(10), 1, 0)
    expect(bank({ ...poor, money: 0 }, 'cha-yen', sale, verdict(10)).money).toBeGreaterThanOrEqual(0)
  })

  it('buys tiers in order and stops at the last', () => {
    let save: Save = rich
    for (const u of UPGRADES) for (let i = 0; i < u.tiers.length; i++) save = buyUpgrade(save, u.id)!
    expect(upgradesForSale(save)).toEqual([])
    expect(buyUpgrade(save, 'filter')).toBeNull()
    expect(equipment(save).servings).toBe(8)
  })

  it('swaps decor within a slot and can clear it', () => {
    const save = place(receiveGift(receiveGift(rich, 'rug:sun'), 'rug:teal'), 'rug:teal')
    expect(save.placed.rug).toBe('teal')
    expect(place(save, 'rug:teal').placed.rug).toBeUndefined()
  })

  it('keeps Cha Yen on the board and the board within its size', () => {
    const all = { ...rich, recipes: MENU.map((d) => d.id) }
    const full = MENU.reduce((s, d) => toggleBoard(s, d.id), all)
    expect(full.board).toHaveLength(BOARD_SIZE)
    expect(toggleBoard(full, 'cha-yen').board).toContain('cha-yen')
  })
})

it('gives people at least a minute, and forever in Cozy', () => {
  for (let day = 1; day <= 80; day++) expect(patienceFor({ ...newSave('A', 'B', 'standard'), day })).toBeGreaterThanOrEqual(60)
  expect(patienceFor(newSave('A', 'B', 'cozy'))).toBeNull()
})
