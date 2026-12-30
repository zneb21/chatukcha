import { describe, expect, it } from 'vitest'
import { drinkById, MENU } from '../content/menu'
import { Bench, IDEAL_STEEP, nextStep, steepScore } from './bench'
import type { Drink, Size } from './drinks'
import { judge, type Wish } from './scoring'

const gear = { steepGood: 2, steepPerfect: 0.75, servings: 4, freshFor: 6 }

/** Follows the guide until the drink is ready to serve. */
function follow(bench: Bench, drink: Drink, wish: Wish) {
  for (let i = 0; i < 400; i++) {
    const step = nextStep(bench, drink, wish)
    switch (step.do) {
      case 'scoop': bench.scoop(step.target!); break
      case 'water': bench.pourWater(0.85); bench.releaseKettle(); break
      case 'steep': bench.steep(0.2); break
      case 'lift': bench.lift(); break
      case 'base': bench.addBase(step.target); break
      case 'flavour': bench.addFlavour(step.target); break
      case 'sweeten': bench.sweeten(0.05); break
      case 'technique': bench.finishMix(step.target, 1); break
      case 'size': bench.chooseSize(step.target); break
      case 'bottom': bench.addBottom(step.target); break
      case 'swirl': bench.swirl(step.target, 0.1); break
      case 'pour': bench.pour(step.target, 0.02); break
      case 'ice': bench.setIce(step.to); break
      case 'foam': bench.addFoam(step.target, 0.04); break
      case 'top': bench.addTop(step.target); break
      case 'torch': bench.torch(0.05); break
      case 'seal': bench.seal(); break
      case 'restart': bench.bin(); break
      case 'serve': return i
    }
  }
  throw new Error(`The guide never finished ${drink.name}`)
}

const wishFor = (drink: Drink, rest: Partial<Wish> = {}): Wish => ({ drinkId: drink.id, size: Object.keys(drink.prices)[0] as Size, sugar: 'signature', ice: 'regular', ...rest })

describe('the guide', () => {
  it('limits scoops and lets the player change the leaves before brewing', () => {
    const bench = new Bench(gear)
    expect(bench.scoop('black')).toBe(true)
    expect(bench.scoop('black')).toBe(true)
    expect(bench.scoop('black')).toBe(false)
    expect(bench.scoop('thai')).toBe(true)
    expect(bench.brew).toMatchObject({ tea: 'thai', scoops: 1 })
  })

  it('never sends the player back to pour into a full, incorrectly layered cup', () => {
    const drink = MENU.find(d => d.recipe.pours.length > 1)!
    const bench = new Bench(gear)
    const wish = wishFor(drink)
    follow(bench, drink, wish)
    const first = bench.cup.pours[0]!
    bench.cup.pours = [{ ...first, amount: 1 }]
    bench.cup.sealed = false
    expect(nextStep(bench, drink, wish).do).toBe('restart')
  })

  it('leads to a perfect cup for every drink, sugar level and ice level', () => {
    for (const drink of MENU)
      for (const sugar of ['signature', 'lite', 'zero'] as const)
        for (const ice of ['none', 'less', 'regular'] as const) {
          const bench = new Bench(gear)
          const wish = wishFor(drink, { sugar, ice })
          follow(bench, drink, wish)
          expect(judge(drink, wish, bench.cup).score, `${drink.name} ${sugar} ${ice}`).toBeGreaterThanOrEqual(95)
        }
  })

  it('recovers after a wrong flavour', () => {
    const bench = new Bench(gear)
    bench.addFlavour('cocoa')
    const drink = drinkById('nom-yen')
    follow(bench, drink, wishFor(drink))
    expect(judge(drink, wishFor(drink), bench.cup).score).toBeGreaterThanOrEqual(95)
  })
})

describe('brewing', () => {
  it('serves four cups from one brew, then needs another', () => {
    const bench = new Bench(gear)
    const drink = drinkById('cha-yen')
    follow(bench, drink, wishFor(drink))
    for (let i = 0; i < 3; i++) {
      bench.next()
      expect(nextStep(bench, drink, wishFor(drink)).station).toBe('mix')
      follow(bench, drink, wishFor(drink))
    }
    bench.next()
    expect(nextStep(bench, drink, wishFor(drink)).station).toBe('brew')
  })

  it('rewards the right moment and forgives a near miss', () => {
    expect(steepScore(IDEAL_STEEP, gear)).toBe(1)
    expect(steepScore(IDEAL_STEEP + 1.5, gear)).toBeGreaterThan(0.6)
    expect(steepScore(IDEAL_STEEP + 9, gear)).toBeLessThan(0.2)
  })
})

describe('undo', () => {
  it('takes back one step at a time and returns the tea', () => {
    const bench = new Bench(gear)
    bench.teas.thai = { left: 4, quality: 1, age: 0 }
    bench.addBase('thai')
    expect(bench.teas.thai.left).toBe(3)
    bench.undo()
    expect(bench.teas.thai.left).toBe(4)
    expect(bench.mix.base).toBeNull()
  })

  it('retraces Build, Mix and Brew in order, counting a continuous pour only once', () => {
    const bench = new Bench(gear)
    bench.scoop('thai')
    bench.scoop('thai')
    bench.pourWater(0.4)
    bench.pourWater(0.45)
    bench.releaseKettle()
    bench.steep(6)
    bench.lift()
    bench.addBase('thai')
    bench.finishMix('pull', 1)
    bench.chooseSize('L')
    bench.startStroke()
    bench.pour('mix', 0.25)
    bench.pour('mix', 0.4)
    expect(bench.undo()).toBe('build')
    expect(bench.level).toBe(0)
    expect(bench.undo()).toBe('build')
    expect(bench.cup.size).toBeNull()
    expect(bench.undo()).toBe('mix')
    expect(bench.mixed).toBe(false)
    expect(bench.undo()).toBe('mix')
    expect(bench.teas.thai?.left).toBe(4)
    expect(bench.undo()).toBe('brew')
    expect(bench.teas.thai).toBeUndefined()
    expect(bench.brew.time).toBe(6)
    expect(bench.undo()).toBe('brew')
    expect(bench.brew.water).toBe(0)
    expect(bench.undo()).toBe('brew')
    expect(bench.brew.scoops).toBe(1)
    expect(bench.undo()).toBe('brew')
    expect(bench.canUndo).toBe(false)
  })

  it('keeps a background steep running when undoing another station', () => {
    const bench = new Bench(gear)
    bench.scoop('thai')
    bench.pourWater(0.85)
    bench.releaseKettle()
    bench.chooseSize('R')
    bench.steep(3)
    expect(bench.undo()).toBe('build')
    expect(bench.brew.time).toBe(3)
  })

  it('stops once the cup is sealed', () => {
    const bench = new Bench(gear)
    bench.chooseSize('R')
    bench.pour('milk', 0.9)
    bench.seal()
    expect(bench.canUndo).toBe(false)
  })
})

it('stops pouring when the cup is full', () => {
  const bench = new Bench(gear)
  bench.chooseSize('R')
  while (bench.pour('milk', 0.05));
  expect(bench.level).toBeLessThan(1.06)
})
