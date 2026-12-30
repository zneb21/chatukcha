import { ICE_LEVEL, isTea, SUGAR_LEVEL, type Base, type Bottom, type Drink, type Flavour, type Foam, type Liquid, type Size, type Swirl, type Tea, type Technique, type Top } from './drinks'
import { emptyCup, emptyMix, portionScore, type Made, type Mix, type Wish } from './scoring'

export type Station = 'brew' | 'mix' | 'build'

export const SCOOPS = 2
export const WATER_LINE = 0.85
/** Seconds of steeping that make perfect tea. */
export const IDEAL_STEEP = 6
export const PULLS = 4

export interface Gear {
  steepGood: number
  steepPerfect: number
  servings: number
  freshFor: number
}

export interface Brew {
  tea: Tea | null
  scoops: number
  water: number
  /** Seconds since the water went in, or null before that. */
  time: number | null
}

export interface ReadyTea {
  left: number
  quality: number
  /** Customers served since it was brewed. */
  age: number
}

const noBrew = (): Brew => ({ tea: null, scoops: 0, water: 0, time: null })

export function steepScore(time: number, gear: Pick<Gear, 'steepGood' | 'steepPerfect'>): number {
  const off = Math.abs(time - IDEAL_STEEP)
  if (off <= gear.steepPerfect) return 1
  if (off <= gear.steepGood) return 1 - 0.4 * ((off - gear.steepPerfect) / (gear.steepGood - gear.steepPerfect))
  return Math.max(0.1, 0.6 - (off - gear.steepGood) * 0.12)
}

/** Everything on the workbench. The scenes show it and call these methods; they hold no rules of their own. */
export class Bench {
  brew: Brew = noBrew()
  teas: Partial<Record<Tea, ReadyTea>> = {}
  mix: Mix = emptyMix()
  /** True once the mix is ready to pour. */
  mixed = false
  cup: Made = emptyCup()
  private past: { station: Station; state: Partial<Pick<Bench, 'mix' | 'mixed' | 'cup' | 'teas' | 'brew'>> }[] = []
  private watering = false

  constructor(public gear: Gear) {}

  /** Remembers the current state so the next step can be undone. */
  private mark(station: Station) {
    // A background steep keeps its time when a Mix or Build action is undone.
    const state = station === 'brew' ? { brew: this.brew, teas: this.teas }
      : station === 'mix' ? { mix: this.mix, mixed: this.mixed, teas: this.teas }
        : { cup: this.cup }
    this.past.push({ station, state: structuredClone(state) })
    if (this.past.length > 40) this.past.shift()
  }

  get canUndo() {
    return this.past.length > 0 && !this.cup.sealed
  }

  undo() {
    if (!this.canUndo) return
    const { station, state } = this.past.pop()!
    Object.assign(this, state)
    this.watering = false
    return station
  }

  // Brewing ---------------------------------------------------------------------------------------------------
  scoop(tea: Tea): boolean {
    if (this.brew.time !== null || (this.brew.tea === tea && this.brew.scoops >= SCOOPS)) return false
    this.mark('brew')
    if (this.brew.tea !== tea) this.brew = { ...noBrew(), tea }
    this.brew.scoops++
    return true
  }

  pourWater(amount: number): boolean {
    if (!this.brew.tea || this.brew.time !== null || this.brew.water >= 1) return false
    if (!this.watering) this.mark('brew')
    this.watering = true
    this.brew.water = Math.min(1, this.brew.water + amount)
    return true
  }

  /** Letting go of the kettle starts the steep, unless there is barely any water yet. */
  releaseKettle() {
    this.watering = false
    if (this.brew.tea && this.brew.time === null && this.brew.water > 0.3) this.brew.time = 0
  }

  steep(seconds: number) {
    if (this.brew.time !== null) this.brew.time += seconds
  }

  /** Lifting the filter ends the brew. Returns how good it is, 0 to 1. */
  lift(): number | null {
    const { tea, scoops, water, time } = this.brew
    if (!tea || time === null) return null
    const amount = scoops === SCOOPS ? 1 : 0.55
    const quality = 0.6 * steepScore(time, this.gear) + 0.2 * amount + 0.2 * portionScore(water, WATER_LINE)
    this.mark('brew')
    this.teas[tea] = { left: this.gear.servings, quality, age: 0 }
    this.brew = noBrew()
    return quality
  }

  emptyFilter() {
    this.watering = false
    this.brew = noBrew()
  }

  // Mixing ----------------------------------------------------------------------------------------------------
  /** Pours a base into the jug. Changing your mind gives the tea back. */
  addBase(base: Base): boolean {
    if (this.mixed || this.mix.base === base) return false
    if (isTea(base) && !this.teas[base]?.left) return false
    this.mark('mix')
    if (this.mix.base && isTea(this.mix.base)) this.teas[this.mix.base]!.left++
    if (isTea(base)) {
      const tea = this.teas[base]!
      tea.left--
      this.mix.steep = tea.age > this.gear.freshFor ? tea.quality * 0.6 : tea.quality
    } else this.mix.steep = 1
    this.mix.base = base
    return true
  }

  addFlavour(flavour: Flavour): boolean {
    if (this.mixed || this.mix.flavours.includes(flavour)) return false
    this.mark('mix')
    this.mix.flavours.push(flavour)
    return true
  }

  startSweetening() {
    this.mark('mix')
  }

  sweeten(amount: number) {
    if (!this.mixed) this.mix.sweet = Math.min(1.5, this.mix.sweet + amount)
  }

  finishMix(technique: Technique, quality: number) {
    if (!this.mix.base || this.mixed) return
    this.mark('mix')
    this.mix.technique = technique
    this.mix.quality = quality
    this.mixed = true
  }

  // Building --------------------------------------------------------------------------------------------------
  chooseSize(size: Size): boolean {
    if (this.cup.sealed || this.cup.size === size) return false
    this.mark('build')
    this.cup.size = size
    return true
  }

  addBottom(kind: Bottom): boolean {
    if (!this.open || (this.cup.bottoms[kind] ?? 0) >= 3) return false
    this.mark('build')
    this.cup.bottoms[kind] = (this.cup.bottoms[kind] ?? 0) + 1
    return true
  }

  /** A cup that can still be filled. */
  get open() {
    return this.cup.size !== null && !this.cup.sealed
  }

  get level() {
    return this.cup.pours.reduce((sum, p) => sum + p.amount, 0)
  }

  startStroke() {
    this.mark('build')
  }

  swirl(kind: Swirl, amount: number) {
    if (!this.open) return
    if (this.cup.swirl?.kind !== kind) this.cup.swirl = { kind, amount: 0 }
    this.cup.swirl.amount = Math.min(1, this.cup.swirl.amount + amount)
  }

  /** Returns false when nothing can be poured. Above 1 the cup spills over and stays full. */
  pour(liquid: Liquid, amount: number): boolean {
    if (!this.open || this.level >= 1 || (liquid === 'mix' && !this.mixed)) return false
    const last = this.cup.pours.at(-1)
    if (liquid === 'mix') this.cup.mix = this.mix
    if (last?.liquid === liquid) last.amount += amount
    else this.cup.pours.push({ liquid, amount })
    return true
  }

  setIce(level: number) {
    if (!this.open) return
    this.mark('build')
    this.cup.ice = level
  }

  addFoam(kind: Foam, amount: number) {
    if (!this.open) return
    if (this.cup.foam?.kind !== kind) this.cup.foam = { kind, amount: 0 }
    this.cup.foam.amount = Math.min(1.2, this.cup.foam.amount + amount)
  }

  addTop(kind: Top): boolean {
    if (!this.open || this.cup.tops.includes(kind)) return false
    this.mark('build')
    this.cup.tops.push(kind)
    return true
  }

  torch(amount: number) {
    if (this.open && this.cup.tops.includes('sugar')) this.cup.torch = Math.min(1.6, this.cup.torch + amount)
  }

  seal(): boolean {
    if (!this.open || this.level < 0.05) return false
    this.cup.sealed = true
    return true
  }

  /** Throws away the cup and the mix, but keeps the brewed tea. */
  bin() {
    this.mix = emptyMix()
    this.mixed = false
    this.cup = emptyCup()
    this.watering = false
    this.past = []
  }

  /** Mika tops up each pitcher before a new order, including remakes. */
  refill(teas: readonly Tea[]) {
    for (const tea of teas) this.teas[tea] = { left: this.gear.servings, quality: 1, age: 0 }
  }

  /** Clears the bench for the next customer. */
  next() {
    this.bin()
    for (const tea of Object.values(this.teas)) tea.age++
  }
}

export type Step =
  | { station: 'brew'; do: 'scoop' | 'water' | 'steep' | 'lift'; target?: Tea }
  | { station: 'mix'; do: 'base'; target: Base }
  | { station: 'mix'; do: 'flavour'; target: Flavour }
  | { station: 'mix'; do: 'sweeten'; target?: undefined }
  | { station: 'mix'; do: 'technique'; target: Technique }
  | { station: 'build'; do: 'size'; target: Size }
  | { station: 'build'; do: 'bottom'; target: Bottom }
  | { station: 'build'; do: 'swirl'; target: Swirl }
  | { station: 'build'; do: 'pour'; target: Liquid; to: number }
  | { station: 'build'; do: 'ice'; target?: undefined; to: number }
  | { station: 'build'; do: 'foam'; target: Foam }
  | { station: 'build'; do: 'top'; target: Top }
  | { station: 'build'; do: 'torch' | 'seal' | 'serve' | 'restart'; target?: undefined }

/** The next correct step for an order, whatever has been done so far. The ghost hand and the tests both follow it. */
export function nextStep(bench: Bench, drink: Drink, wish: Wish): Step {
  const { recipe } = drink
  const { cup, mix, brew } = bench
  if (cup.sealed) return { station: 'build', do: 'serve' }

  const usesMix = recipe.pours.some((p) => p.liquid === 'mix')
  if (usesMix && !bench.mixed) {
    if (mix.flavours.some((f) => !recipe.flavours.includes(f))) return { station: 'build', do: 'restart' }
    if (mix.base !== recipe.base) {
      if (isTea(recipe.base) && !bench.teas[recipe.base]?.left) {
        if (brew.time !== null) return { station: 'brew', do: brew.time >= IDEAL_STEEP - bench.gear.steepPerfect * 0.6 ? 'lift' : 'steep' }
        if (brew.tea !== recipe.base || brew.scoops < SCOOPS) return { station: 'brew', do: 'scoop', target: recipe.base }
        return { station: 'brew', do: 'water' }
      }
      return { station: 'mix', do: 'base', target: recipe.base }
    }
    const flavour = recipe.flavours.find((f) => !mix.flavours.includes(f))
    if (flavour) return { station: 'mix', do: 'flavour', target: flavour }
    if (mix.sweet < SUGAR_LEVEL[wish.sugar] - 0.06) return { station: 'mix', do: 'sweeten' }
    return { station: 'mix', do: 'technique', target: recipe.technique }
  }

  if (cup.size !== wish.size) return { station: 'build', do: 'size', target: wish.size }
  if (recipe.swirl && (cup.swirl?.kind !== recipe.swirl || cup.swirl.amount < 0.8)) return { station: 'build', do: 'swirl', target: recipe.swirl }
  const bottoms = { ...recipe.bottoms }
  if (wish.addon) bottoms[wish.addon] = (bottoms[wish.addon] ?? 0) + 1
  for (const [kind, scoops] of Object.entries(bottoms) as [Bottom, number][]) if ((cup.bottoms[kind] ?? 0) < scoops) return { station: 'build', do: 'bottom', target: kind }
  if (cup.ice !== ICE_LEVEL[wish.ice]) return { station: 'build', do: 'ice', to: ICE_LEVEL[wish.ice] }
  let line = 0
  for (const [i, pour] of recipe.pours.entries()) {
    line += pour.amount
    const layer = cup.pours[i]
    if (layer && layer.liquid !== pour.liquid) return { station: 'build', do: 'restart' }
    if ((layer?.amount ?? 0) < pour.amount * 0.95) {
      if (bench.level >= 1 || cup.pours.length > i + 1) return { station: 'build', do: 'restart' }
      return { station: 'build', do: 'pour', target: pour.liquid, to: line }
    }
  }
  if (recipe.foam && (cup.foam?.amount ?? 0) < 0.77) return { station: 'build', do: 'foam', target: recipe.foam }
  const top = recipe.tops.find((t) => !cup.tops.includes(t))
  if (top) return { station: 'build', do: 'top', target: top }
  if (recipe.torch && cup.torch < 0.9) return { station: 'build', do: 'torch' }
  return { station: 'build', do: 'seal' }
}
