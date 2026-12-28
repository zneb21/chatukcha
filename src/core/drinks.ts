export type Tea = 'thai' | 'green' | 'black' | 'tuki'
export type Base = Tea | 'milk' | 'lemonade'
export type Flavour =
  | 'pink' | 'cocoa' | 'okinawa' | 'banana' | 'matcha' | 'rabbit' | 'hazelnut' | 'pistachio'
  | 'yuzu' | 'blueberry' | 'lychee' | 'peach' | 'strawberry' | 'mulberry' | 'sakura'
export type Technique = 'pull' | 'shake' | 'whisk' | 'blend' | 'none'
export type Bottom = 'pearls' | 'small' | 'jelly' | 'grass' | 'pudding' | 'bomb' | 'mochi'
export type Swirl = 'cheesecake' | 'oreo' | 'ube' | 'ichigo' | 'brown' | 'shell'
export type Foam = 'seasalt' | 'teacream' | 'cheesesalt' | 'whipped' | 'pistachiocream'
export type Top = 'sugar' | 'biscoff' | 'pistachio' | 'cookiebits' | 'kataifi' | 'lemon' | 'berries' | 'strawberry'
export type Liquid = 'mix' | 'milk' | 'lemonade'
export type Size = 'R' | 'L' | 'T'
export type Sugar = 'signature' | 'lite' | 'zero'
export type Ice = 'none' | 'less' | 'regular'
export type Series = 'classics' | 'panda' | 'cheesecake' | 'specialty' | 'fruit' | 'titan'

export interface Recipe {
  base: Base
  flavours: Flavour[]
  technique: Technique
  /** Scoops for each piece at the bottom. */
  bottoms: Partial<Record<Bottom, number>>
  swirl?: Swirl
  /** Poured in this order. Amounts are shares of a full cup. */
  pours: { liquid: Liquid; amount: number }[]
  foam?: Foam
  tops: Top[]
  /** The sugar top has to be torched. */
  torch: boolean
}

export interface Drink {
  id: string
  name: string
  series: Series
  prices: Partial<Record<Size, number>>
  /** First day the recipe is sold. */
  day: number
  /** Ingredients as the menu lists them. */
  made: string
  recipe: Recipe
  /** Words customers use for it, from plain to puzzling. */
  hints: { taglish: string; describe: string; riddle: string }
}

export const SUGAR_LEVEL: Record<Sugar, number> = { signature: 1, lite: 0.5, zero: 0 }
export const ICE_LEVEL: Record<Ice, number> = { none: 0, less: 1, regular: 2 }
export const TEAS: readonly Base[] = ['thai', 'green', 'black', 'tuki']
export const isTea = (base: Base): base is Tea => TEAS.includes(base)

/** Drinks without milk, cream or cheesecake. */
export const dairyFree = ({ recipe }: Drink) =>
  (recipe.base === 'lemonade' || recipe.technique === 'shake') && !recipe.foam && !recipe.swirl && !recipe.pours.some((p) => p.liquid === 'milk')

export const isFruity = ({ recipe }: Drink) => recipe.base === 'lemonade' || recipe.technique === 'shake'
export const isChocolate = ({ recipe }: Drink) => recipe.flavours.includes('cocoa')
export const isTorched = ({ recipe }: Drink) => recipe.torch
