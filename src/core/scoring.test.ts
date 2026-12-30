import { describe, expect, it } from 'vitest'
import { drinkById, MENU } from '../content/menu'
import { ICE_LEVEL, type Size } from './drinks'
import { emptyCup, idealCup, judge, portionScore, type Made, type Wish } from './scoring'

const wishFor = (drinkId: string, rest: Partial<Wish> = {}): Wish => ({ drinkId, size: Object.keys(drinkById(drinkId).prices)[0] as Size, sugar: 'signature', ice: 'regular', ...rest })
const change = (id: string, edit: (cup: Made) => void, rest: Partial<Wish> = {}) => {
  const wish = wishFor(id, rest)
  const cup = idealCup(drinkById(id), wish)
  edit(cup)
  return judge(drinkById(id), wish, cup)
}

describe('judge', () => {
  it('takes zero sugar and no ice seriously, including when both are missed', () => {
    const drink = drinkById('cha-yen')
    const cup = idealCup(drink, wishFor(drink.id))
    expect(judge(drink, wishFor(drink.id, { sugar: 'zero' }), cup).score).toBeLessThan(90)
    expect(judge(drink, wishFor(drink.id, { ice: 'none' }), cup).score).toBeLessThan(90)
    expect(judge(drink, wishFor(drink.id, { sugar: 'zero', ice: 'none' }), cup).score).toBeLessThan(75)
  })

  it('gives every drink on the menu full marks when made perfectly', () => {
    for (const drink of MENU)
      for (const sugar of ['signature', 'lite', 'zero'] as const) {
        const wish = wishFor(drink.id, { sugar })
        expect(judge(drink, wish, idealCup(drink, wish)), drink.name).toEqual({ score: 100, mood: 'bright', flaw: null })
      }
  })

  it('never confuses one drink with another', () => {
    for (const wanted of MENU)
      for (const served of MENU) {
        if (wanted === served || wanted.series === 'titan' || served.series === 'titan') continue
        const wish = wishFor(wanted.id)
        const cup = { ...idealCup(served, wishFor(served.id)), size: wish.size }
        expect(judge(wanted, wish, cup).score, `${served.name} for ${wanted.name}`).toBeLessThan(90)
      }
  })

  it('caps the wrong drink at 40', () => {
    const verdict = judge(drinkById('cha-yen'), wishFor('cha-yen'), idealCup(drinkById('cha-khiao'), wishFor('cha-khiao')))
    expect(verdict.score).toBeLessThanOrEqual(40)
    expect(verdict.flaw).toBe('drink')
  })

  it('caps dairy at 30 when the customer cannot have it', () => {
    const verdict = change('honey-yuzu', (cup) => (cup.foam = { kind: 'seasalt', amount: 0.8 }), { noDairy: true })
    expect(verdict.score).toBeLessThanOrEqual(30)
    expect(verdict.flaw).toBe('dairy')
  })

  it.each([
    ['sweet', (c: Made) => (c.mix!.sweet = 1), { sugar: 'zero' as const }],
    ['bland', (c: Made) => (c.mix!.sweet = 0), {}],
    ['ice', (c: Made) => (c.ice = ICE_LEVEL.none), {}],
    ['steep', (c: Made) => (c.mix!.steep = 0.1), {}],
    ['technique', (c: Made) => (c.mix!.quality = 0.1), {}],
    ['seal', (c: Made) => (c.sealed = false), {}],
    ['low', (c: Made) => (c.pours[0]!.amount = 0.6), {}],
    ['size', (c: Made) => (c.size = 'L'), {}],
  ])('explains %s', (flaw, edit, rest) => {
    const verdict = change('cha-yen', edit, rest)
    expect(verdict.flaw).toBe(flaw)
    expect(verdict.score).toBeLessThan(100)
  })

  it('tells raw sugar from burnt sugar', () => {
    expect(change('black-tiger', (c) => (c.torch = 0)).flaw).toBe('untorched')
    expect(change('black-tiger', (c) => (c.torch = 1.6)).flaw).toBe('burnt')
  })

  it('cares which layer goes in first', () => {
    expect(change('ruby', (c) => c.pours.reverse()).flaw).toBe('layers')
  })

  it('counts add-ons', () => {
    const wish = wishFor('cha-yen', { addon: 'pearls' })
    expect(judge(drinkById('cha-yen'), wish, idealCup(drinkById('cha-yen'), wishFor('cha-yen'))).flaw).toBe('missing')
  })

  it('gives an empty cup almost nothing', () => {
    expect(judge(drinkById('cha-yen'), wishFor('cha-yen'), emptyCup()).score).toBeLessThan(20)
  })
})

it('scores portions fairly', () => {
  expect(portionScore(0.92, 0.92)).toBe(1)
  expect(portionScore(0.96, 0.92)).toBe(1)
  expect(portionScore(0.7, 0.92)).toBeGreaterThan(0.3)
  expect(portionScore(0.4, 0.92)).toBe(0)
})
