import { dairyFree, isChocolate, isFruity, isTorched, type Bottom, type Drink, type Ice, type Size, type Sugar } from './drinks'
import type { Random } from './random'
import type { Wish } from './scoring'
import type { Character } from './story'

export type OrderStyle = 'direct' | 'taglish' | 'describe' | 'mood' | 'riddle'

/** Older saves can list alternatives that cannot be sold with the requested options. */
export function fitsWish(d: Drink, wish: Wish) {
  return d.id !== wish.drinkId && d.prices[wish.size] !== undefined &&
    (!wish.addon || !d.recipe.bottoms[wish.addon]) &&
    (wish.sugar === 'signature' || d.recipe.pours.some((p) => p.liquid === 'mix'))
}

export interface Order {
  wish: Wish
  /** Other drinks that would also satisfy the request. */
  also: string[]
  event?: 'lucky' | 'festival'
  style: OrderStyle
  /** What the customer says. */
  text: string
  /** The clearer version, after "Ano po?". */
  clearer: string
  /** The drink named outright, after asking twice. */
  plain: string
}

/** The styles a customer may use on a given day, and how often. */
const STYLES: readonly { from: number; weights: Partial<Record<OrderStyle, number>> }[] = [
  { from: 1, weights: { direct: 1 } },
  { from: 2, weights: { direct: 0.7, taglish: 0.3 } },
  { from: 4, weights: { direct: 0.45, taglish: 0.3, describe: 0.25 } },
  { from: 8, weights: { direct: 0.3, taglish: 0.25, describe: 0.3, mood: 0.15 } },
  { from: 14, weights: { direct: 0.2, taglish: 0.2, describe: 0.28, mood: 0.17, riddle: 0.15 } },
  { from: 24, weights: { direct: 0.15, taglish: 0.2, describe: 0.27, mood: 0.18, riddle: 0.2 } },
]

const MOODS: readonly { matches: (d: Drink) => boolean; noDairy?: boolean; lines: string[] }[] = [
  { matches: (d) => isFruity(d) && dairyFree(d), noDairy: true, lines: ['Something fruity, no milk. I have a long bus ride.', 'Milk and I are not speaking. Anything sour and cold?', 'Walang gatas po, please. Something that tastes like fruit.'] },
  { matches: isChocolate, lines: ['Three meetings, no soul left. Make it chocolate.', 'I need chocolate. It is not a want, it is a need.'] },
  { matches: isTorched, lines: ['Surprise me with fire.', 'I want to see something burn. Safely. In a cup.'] },
  { matches: (d) => d.recipe.swirl === 'cheesecake' || d.recipe.swirl === 'oreo' || d.recipe.swirl === 'ube' || d.recipe.swirl === 'ichigo', lines: ['I skipped dessert, so I want to drink it. Something with cheesecake.', 'Is there a cake I can drink?'] },
  { matches: (d) => d.recipe.base === 'thai' && d.recipe.technique === 'pull', lines: ['Something orange. I am having an orange day.'] },
  { matches: (d) => Boolean(d.recipe.bottoms.pearls), lines: ['I want to chew my problems away. Pearls, please, any kind.', 'Something with sago at the bottom. The rest is up to you.'] },
]

const DIRECT = ['One {drink}, please.', '{drink} po, isa.', 'Can I get a {drink}?', '{drink}. Thank you!', 'Isang {drink} nga po.']
const SAY: { size: Record<Size, string>; sugar: Record<Sugar, string[]>; ice: Record<Ice, string[]>; addon: string[] } = {
  size: { R: 'Regular size.', L: 'Large.', T: 'Titan!' },
  sugar: { signature: [], lite: ['Half sugar.', 'Not too sweet.', 'Konting tamis lang.'], zero: ['No sugar at all.', 'Zero sugar, please.', 'Walang asukal po.'] },
  ice: { regular: [], less: ['Less ice.', 'Konting ice lang.'], none: ['No ice.', 'Walang ice po.'] },
  addon: ['Add {addon}.', 'With {addon}, please.'],
}

export function pickStyle(day: number, random: Random): OrderStyle {
  const { weights } = [...STYLES].reverse().find((s) => day >= s.from)!
  let at = random.next()
  for (const [style, weight] of Object.entries(weights) as [OrderStyle, number][]) if ((at -= weight) < 0) return style
  return 'direct'
}

interface Request {
  drink: Drink
  /** Everything the shop can make today. */
  board: readonly Drink[]
  day: number
  random: Random
  addons: readonly Bottom[]
  addonName: (id: Bottom) => string
  who?: Character | undefined
  style?: OrderStyle | undefined
}

/** Writes an order that can always be worked out from what the customer says. */
export function writeOrder({ drink, board, day, random, addons, addonName, who, style }: Request): Order {
  const sizes = Object.keys(drink.prices) as Size[]
  const habit = who?.habit ?? {}
  const roll = random.next()
  const plainMix = drink.recipe.pours.some((p) => p.liquid === 'mix')
  const wish: Wish = {
    drinkId: drink.id,
    size: habit.size && sizes.includes(habit.size) ? habit.size : random.pick(sizes),
    sugar: plainMix ? (habit.sugar ?? (roll < 0.58 ? 'signature' : roll < 0.86 ? 'lite' : 'zero')) : 'signature',
    ice: habit.ice ?? (random.chance(0.6) ? 'regular' : random.chance(0.7) ? 'less' : 'none'),
  }
  const possible = addons.filter((a) => !drink.recipe.bottoms[a])
  if (day >= 4 && possible.length && !who?.says && random.chance(0.14)) wish.addon = random.pick(possible)

  let use = style ?? pickStyle(day, random)
  let also: string[] = []
  let line: string
  if (use === 'mood') {
    const mood = random.shuffle(MOODS).find((m) => m.matches(drink))
    if (mood) {
      line = random.pick(mood.lines)
      also = board.filter((d) => fitsWish(d, wish) && mood.matches(d)).map((d) => d.id)
      if (mood.noDairy) wish.noDairy = true
    } else {
      use = 'describe'
      line = drink.hints.describe
    }
  } else if (use === 'direct') line = random.pick(DIRECT).replace('{drink}', drink.name)
  else line = drink.hints[use]
  if (who?.says && who.usual === drink.id) {
    line = who.says
    use = 'riddle'
  }

  const extras = [
    sizes.length > 1 ? SAY.size[wish.size] : '',
    wish.sugar === 'signature' ? '' : random.pick(SAY.sugar[wish.sugar]),
    wish.ice === 'regular' ? '' : random.pick(SAY.ice[wish.ice]),
    wish.addon ? random.pick(SAY.addon).replace('{addon}', addonName(wish.addon)) : '',
  ].filter(Boolean)
  const tail = extras.length ? ` ${extras.join(' ')}` : ''
  const clearer = use === 'direct' || use === 'describe' ? `The ${drink.name}.` : drink.hints.describe
  return { wish, also, style: use, text: line + tail, clearer, plain: `It's the ${drink.name}.` }
}
