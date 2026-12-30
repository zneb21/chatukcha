import { ICE_LEVEL, isTea, SUGAR_LEVEL, type Base, type Bottom, type Drink, type Flavour, type Foam, type Ice, type Liquid, type Size, type Sugar, type Swirl, type Technique, type Top } from './drinks'

export interface Wish {
  drinkId: string
  size: Size
  sugar: Sugar
  ice: Ice
  addon?: Bottom | undefined
  noDairy?: boolean | undefined
}

export interface Mix {
  base: Base | null
  flavours: Flavour[]
  /** Condensed milk or syrup, where 1 is the shop's signature sweetness. */
  sweet: number
  technique: Technique
  /** How well the technique went, 0 to 1. */
  quality: number
  /** How well the tea was steeped, 0 to 1. */
  steep: number
}

export interface Made {
  size: Size | null
  mix: Mix | null
  bottoms: Partial<Record<Bottom, number>>
  swirl: { kind: Swirl; amount: number } | null
  pours: { liquid: Liquid; amount: number }[]
  ice: number
  foam: { kind: Foam; amount: number } | null
  tops: Top[]
  /** 0 is raw, 1 is golden, above 1 is burning. */
  torch: number
  sealed: boolean
}

export const emptyMix = (): Mix => ({ base: null, flavours: [], sweet: 0, technique: 'none', quality: 1, steep: 1 })
export const emptyCup = (): Made => ({ size: null, mix: null, bottoms: {}, swirl: null, pours: [], ice: 0, foam: null, tops: [], torch: 0, sealed: false })

export type Flaw =
  | 'drink' | 'dairy' | 'missing' | 'extra' | 'size' | 'low' | 'spill' | 'layers' | 'scoops'
  | 'steep' | 'technique' | 'swirl' | 'burnt' | 'untorched' | 'sweet' | 'bland' | 'ice' | 'seal' | 'foam'

export interface Verdict {
  score: number
  mood: 'bright' | 'happy' | 'okay' | 'confused'
  /** The single most useful thing to improve, if anything was off. */
  flaw: Flaw | null
}

const WEIGHTS = { ingredients: 40, portions: 25, technique: 20, taste: 10, finish: 5 }

/** Full marks within 6% of the target, then down in a straight line to nothing at 35% off. */
export function portionScore(actual: number, target: number): number {
  const off = Math.abs(actual - target) / target
  return off <= 0.06 ? 1 : Math.max(0, 1 - (off - 0.06) / 0.29)
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length

/** Compares the cup with what the customer wanted. */
export function judge(drink: Drink, wish: Wish, made: Made): Verdict {
  const { recipe } = drink
  const flaws: [Flaw, number][] = []
  const lose = (flaw: Flaw, points: number) => {
    if (points > 0.02) flaws.push([flaw, points])
  }

  // Which things went in at all.
  const usesMix = recipe.pours.some((p) => p.liquid === 'mix')
  const wantBottoms: Partial<Record<Bottom, number>> = { ...recipe.bottoms }
  if (wish.addon) wantBottoms[wish.addon] = (wantBottoms[wish.addon] ?? 0) + 1
  const want = new Set<string>([`size:${wish.size}`, ...Object.keys(wantBottoms), ...recipe.tops, ...recipe.pours.map((p) => `pour:${p.liquid}`)])
  if (usesMix) for (const token of [`base:${recipe.base}`, ...recipe.flavours.map((f) => `flavour:${f}`)]) want.add(token)
  if (recipe.swirl) want.add(`swirl:${recipe.swirl}`)
  if (recipe.foam) want.add(`foam:${recipe.foam}`)

  const have = new Set<string>([`size:${made.size}`, ...Object.keys(made.bottoms).filter((k) => made.bottoms[k as Bottom]), ...made.tops, ...made.pours.map((p) => `pour:${p.liquid}`)])
  const pouredMix = made.pours.some((p) => p.liquid === 'mix') ? made.mix : null
  if (pouredMix) for (const token of [`base:${pouredMix.base}`, ...pouredMix.flavours.map((f) => `flavour:${f}`)]) have.add(token)
  if (made.swirl) have.add(`swirl:${made.swirl.kind}`)
  if (made.foam) have.add(`foam:${made.foam.kind}`)

  const missing = [...want].filter((t) => !have.has(t))
  const extra = [...have].filter((t) => !want.has(t))
  const matched = want.size - missing.length
  const ingredients = matched / (want.size + extra.filter((t) => !t.startsWith('size:')).length)
  if (missing.some((t) => t.startsWith('size:'))) lose('size', 0.2)
  lose('missing', missing.filter((t) => !t.startsWith('size:')).length * 0.2)
  lose('extra', extra.filter((t) => !t.startsWith('size:')).length * 0.15)

  // How much of each.
  const portions: number[] = []
  const target = recipe.pours.reduce((sum, p) => sum + p.amount, 0)
  const total = made.pours.reduce((sum, p) => sum + p.amount, 0)
  const fill = portionScore(total, target)
  portions.push(fill)
  lose(total > target ? 'spill' : 'low', (1 - fill) * 0.35)
  if (recipe.pours.length > 1) {
    const layers = mean(recipe.pours.map((p) => portionScore(made.pours.filter((m) => m.liquid === p.liquid).reduce((s, m) => s + m.amount, 0), p.amount)))
    const order = recipe.pours.every((p, i) => made.pours[i]?.liquid === p.liquid) ? 1 : 0.4
    portions.push(layers * order)
    lose('layers', (1 - layers * order) * 0.25)
  }
  for (const [kind, scoops] of Object.entries(wantBottoms) as [Bottom, number][]) {
    const score = portionScore(made.bottoms[kind] ?? 0, scoops)
    portions.push(score)
    if (made.bottoms[kind]) lose('scoops', (1 - score) * 0.15)
  }

  // How well it was made.
  const technique: number[] = []
  if (usesMix && isTea(recipe.base)) {
    technique.push(pouredMix?.steep ?? 0)
    if (pouredMix) lose('steep', (1 - pouredMix.steep) * 0.2)
  }
  if (usesMix && recipe.technique !== 'none') {
    const right = pouredMix?.technique === recipe.technique ? pouredMix.quality : 0
    technique.push(right)
    if (pouredMix) lose('technique', (1 - right) * 0.22)
  } else if (pouredMix && pouredMix.technique !== 'none') {
    technique.push(0.4)
    lose('technique', 0.12)
  }
  if (recipe.swirl) {
    const cover = made.swirl?.kind === recipe.swirl ? Math.min(1, made.swirl.amount / 0.8) : 0
    technique.push(cover)
    if (made.swirl) lose('swirl', (1 - cover) * 0.15)
  }
  if (recipe.torch) {
    const golden = made.torch > 1 ? Math.max(0, 1 - (made.torch - 1) * 2) : Math.min(1, made.torch / 0.85)
    technique.push(golden)
    lose(made.torch > 1 ? 'burnt' : 'untorched', (1 - golden) * 0.2)
  }

  // Sweetness and ice.
  const taste: number[] = []
  if (usesMix) {
    const off = (pouredMix?.sweet ?? 0) - SUGAR_LEVEL[wish.sugar]
    const score = Math.max(0, 1 - Math.max(0, Math.abs(off) - 0.1) * 2.2)
    taste.push(score)
    if (pouredMix) lose(off > 0 ? 'sweet' : 'bland', (1 - score) * 0.14)
  }
  const ice = 1 - Math.abs(made.ice - ICE_LEVEL[wish.ice]) / 2
  taste.push(ice)
  lose('ice', (1 - ice) * 0.12)

  const finish = [made.sealed ? 1 : 0]
  if (!made.sealed) lose('seal', 0.06)
  if (recipe.foam) {
    const score = made.foam?.kind === recipe.foam ? portionScore(made.foam.amount, 0.8) : 0
    finish.push(score)
    if (made.foam) lose('foam', (1 - score) * 0.06)
  }

  const parts: [number, number][] = [
    [WEIGHTS.ingredients, ingredients],
    [WEIGHTS.portions, mean(portions)],
    [WEIGHTS.taste, mean(taste)],
    [WEIGHTS.finish, mean(finish)],
  ]
  if (technique.length) parts.push([WEIGHTS.technique, mean(technique)])
  const weight = parts.reduce((sum, [w]) => sum + w, 0)
  let score = (parts.reduce((sum, [w, value]) => sum + w * value, 0) / weight) * 100

  const wrongBase = usesMix ? [...missing, ...extra].some((t) => t.startsWith('base:') || t.startsWith('flavour:')) : missing.includes('pour:milk')
  if (wrongBase) {
    score = Math.min(score, 40)
    lose('drink', 2)
  }
  // A whole layer that is missing or uninvited changes the drink, so it can never count as perfect.
  if ([...missing, ...extra].some((t) => t.startsWith('swirl:') || t.startsWith('foam:'))) score = Math.min(score, 74)
  const dairy = Boolean(made.swirl || made.foam || made.pours.some((p) => p.liquid === 'milk') || (pouredMix && pouredMix.base === 'milk'))
  if (wish.noDairy && dairy) {
    score = Math.min(score, 30)
    lose('dairy', 3)
  }

  // Missing a requested preference cannot earn a perfect reaction.
  const wrongSugar = usesMix && Math.abs((pouredMix?.sweet ?? 0) - SUGAR_LEVEL[wish.sugar]) > 0.24
  const wrongIce = made.ice !== ICE_LEVEL[wish.ice]
  if (wrongSugar || wrongIce) score = Math.min(score, wrongSugar && wrongIce ? 66 : 84)
  if (wish.addon && !made.bottoms[wish.addon]) score = Math.min(score, 74)
  score = Math.round(score)
  flaws.sort((a, b) => b[1] - a[1])
  return { score, mood: moodFor(score), flaw: flaws[0]?.[0] ?? null }
}

export const moodFor = (score: number): Verdict['mood'] => (score >= 90 ? 'bright' : score >= 75 ? 'happy' : score >= 55 ? 'okay' : 'confused')

/** A flawless cup for a wish. Used by tests, the tutorial's ghost hand and the helper. */
export function idealCup(drink: Drink, wish: Wish): Made {
  const { recipe } = drink
  const usesMix = recipe.pours.some((p) => p.liquid === 'mix')
  const bottoms = { ...recipe.bottoms }
  if (wish.addon) bottoms[wish.addon] = (bottoms[wish.addon] ?? 0) + 1
  return {
    size: wish.size,
    mix: usesMix ? { base: recipe.base, flavours: [...recipe.flavours], sweet: SUGAR_LEVEL[wish.sugar], technique: recipe.technique, quality: 1, steep: 1 } : null,
    bottoms,
    swirl: recipe.swirl ? { kind: recipe.swirl, amount: 0.9 } : null,
    pours: recipe.pours.map((p) => ({ ...p })),
    ice: ICE_LEVEL[wish.ice],
    foam: recipe.foam ? { kind: recipe.foam, amount: 0.8 } : null,
    tops: [...recipe.tops],
    torch: recipe.torch ? 0.95 : 0,
    sealed: true,
  }
}
