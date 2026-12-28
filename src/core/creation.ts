import { useCreation, MINE } from '../content/menu'
import type { Base, Bottom, Drink, Flavour, Foam, Recipe, Swirl, Technique, Top } from './drinks'
import { BOARD_SIZE, type Save } from './progress'

/** The choices behind a signature drink. */
export interface Creation {
  name: string
  base: Base
  flavour: Flavour | null
  inside: Bottom | Swirl | null
  foam: Foam | null
  top: Top | null
}

export const CREATION_DAY = 38
export const CREATION_PRICE = 180

/** Milk goes with creamy flavours and lemonade with bright ones, so every combination could be a real drink. */
export const CHOICES = {
  base: ['thai', 'green', 'black', 'tuki', 'milk', 'lemonade'] as Base[],
  creamy: ['cocoa', 'pink', 'banana', 'okinawa', 'matcha', 'rabbit', 'hazelnut', 'pistachio'] as Flavour[],
  bright: ['yuzu', 'blueberry', 'lychee', 'peach', 'strawberry', 'mulberry', 'sakura'] as Flavour[],
  bottoms: ['pearls', 'small', 'jelly', 'grass', 'pudding', 'bomb', 'mochi'] as Bottom[],
  swirls: ['cheesecake', 'oreo', 'ube', 'ichigo', 'brown', 'shell'] as Swirl[],
  foams: ['seasalt', 'teacream', 'cheesesalt', 'whipped', 'pistachiocream'] as Foam[],
  tops: ['sugar', 'biscoff', 'pistachio', 'cookiebits', 'kataifi', 'lemon', 'berries', 'strawberry'] as Top[],
}

export const flavoursFor = (base: Base) => (base === 'lemonade' ? CHOICES.bright : CHOICES.creamy)
export const insidesFor = (base: Base): (Bottom | Swirl)[] => (base === 'lemonade' ? CHOICES.bottoms : [...CHOICES.bottoms, ...CHOICES.swirls])
export const foamsFor = (base: Base) => (base === 'lemonade' ? [] : CHOICES.foams)

export function toDrink(c: Creation): Drink {
  const swirl = CHOICES.swirls.find((s) => s === c.inside)
  const bottom = CHOICES.bottoms.find((b) => b === c.inside)
  const technique: Technique = c.base === 'lemonade' ? 'shake' : c.flavour === 'matcha' ? 'whisk' : c.flavour === 'pistachio' ? 'blend' : 'pull'
  const recipe: Recipe = {
    base: c.base,
    flavours: c.flavour ? [c.flavour] : [],
    technique,
    bottoms: bottom ? { [bottom]: 1 } : {},
    ...(swirl ? { swirl } : {}),
    pours: [{ liquid: 'mix', amount: 0.92 }],
    ...(c.foam ? { foam: c.foam } : {}),
    tops: c.top ? [c.top] : [],
    torch: c.top === 'sugar',
  }
  return {
    id: MINE, name: c.name, series: 'specialty', prices: { L: CREATION_PRICE }, day: CREATION_DAY, made: 'Your own recipe. Nobody else has it.', recipe,
    hints: { taglish: `Yung gawa mo po, 'yung ${c.name}.`, describe: 'The one you made up yourself. Everybody is talking about it.', riddle: 'I am on one menu in the whole world, and you wrote me.' },
  }
}

/** Puts a designed drink on the menu. It replaces the one before it. */
export function create(save: Save, creation: Creation): Save {
  const recipes = save.recipes.includes(MINE) ? save.recipes : [...save.recipes, MINE]
  const [first, ...rest] = save.board.filter((id) => id !== MINE)
  const board = [first ?? 'cha-yen', ...rest.slice(-(BOARD_SIZE - 2)), MINE]
  const best = Object.fromEntries(Object.entries(save.stats.best).filter(([id]) => id !== MINE))
  return { ...save, creation, recipes, board, stats: { ...save.stats, best } }
}

/** Makes the shop's own drink known to the menu. */
export const recall = (save: Save | null) => useCreation(save?.creation ? toDrink(save.creation) : null)
