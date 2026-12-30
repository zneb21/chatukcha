import type { Drink, Size } from './drinks'
import type { Bottom } from './drinks'
import type { Creation } from './creation'
import { themeOf, tipBonus, type Week } from './endless'
import type { Verdict } from './scoring'
import type { Decor } from '../content/decor'
import { STARTING_DECOR } from '../content/decor'
import type { UpgradeId } from '../content/upgrades'
import { UPGRADES, upgradeById } from '../content/upgrades'
import { ADDONS, drinkById, MENU } from '../content/menu'

export type Pace = 'cozy' | 'standard' | 'rush'

export interface Save {
  version: 1
  name: string
  shop: string
  pace: Pace
  day: number
  money: number
  recipes: string[]
  /** Drinks on sale today, once there are more recipes than room on the board. */
  board: string[]
  upgrades: Partial<Record<UpgradeId, number>>
  decor: string[]
  /** Style shown in each slot. */
  placed: Record<string, string>
  /** Story visits already seen, by character. */
  beats: Record<string, number>
  /** Present from 1.0.5. Earlier shops have only story counts. */
  customers?: Record<string, { visits: number; happy: number; last: number }>
  lessons: string[]
  /** The signature drink designed for the festival, if any. */
  creation: Creation | null
  /** Where the numbers stood when this week began. Only used after the festival. */
  week?: Week
  /** Weekly goals met after the festival. */
  stars?: number
  stats: { served: number; bright: number; earned: number; tips: number; best: Record<string, number>; streak: number; longest: number }
  savedAt: number
}

export const BOARD_SIZE = 14
const INGREDIENTS = 0.3

export function newSave(name: string, shop: string, pace: Pace): Save {
  return {
    version: 1, name, shop, pace, day: 1, money: 200, recipes: ['cha-yen'], board: ['cha-yen'], upgrades: {}, decor: [...STARTING_DECOR],
    placed: Object.fromEntries(STARTING_DECOR.map((id) => id.split(':') as [string, string])),
    beats: {}, lessons: [], creation: null,
    stats: { served: 0, bright: 0, earned: 0, tips: 0, best: {}, streak: 0, longest: 0 }, savedAt: 0,
  }
}

export const tier = (save: Save, id: UpgradeId) => save.upgrades[id] ?? 0

/** What the shop's equipment currently does. Every rule that depends on an upgrade reads it from here. */
export function equipment(save: Save) {
  const t = (id: UpgradeId) => tier(save, id)
  return {
    /** Seconds each side of the ideal steep that still count as good and as perfect. */
    tiers: save.upgrades,
    steepGood: 2 + t('filter') * 0.5,
    steepPerfect: 0.75 + t('filter') * 0.3,
    servings: 4 + t('pitchers') * 2,
    bell: t('bell') > 0,
    freshFor: [6, 9, 999][t('jars')]!,
    pourSpeed: 1 + t('kettle') * 0.35,
    wobble: 1 - t('balance') * 0.22,
    shakeEase: 1 + t('whisk') * 0.35,
    torchWidth: 1 + t('torch') * 0.35,
    guideGlow: t('guide') > 0,
    guideSlow: t('guide') > 1,
    swirlSpeed: 1 + t('ladle') * 0.5,
    tapSeal: t('sealer') > 0,
    patience: 100 * (1 + t('fan') * 0.12 + t('music') * 0.1),
    tips: 1 + t('sign') * 0.12 + Math.min(0.24, save.decor.length * 0.008),
    helperBrews: t('helper') > 0,
    helperSeals: t('helper') > 1,
  }
}

/** Seconds a customer waits happily, or null when nobody is counting. */
export function patienceFor(save: Save): number | null {
  if (save.pace === 'cozy') return null
  const early = Math.max(0.7, 1 - (save.day - 1) * 0.0075)
  return Math.max(60, equipment(save).patience * early) * (save.pace === 'rush' ? 0.7 : 1)
}

export interface Sale {
  price: number
  cost: number
  tip: number
  net: number
}

export function sell(save: Save, drink: Drink, size: Size, addon: Bottom | undefined, verdict: Verdict, patience: number, hints: number): Sale {
  const full = (drink.prices[size] ?? 0) + (addon ? ADDONS[addon].price : 0)
  const price = verdict.mood === 'confused' ? Math.round(full / 2) : full
  const rate = verdict.mood === 'bright' ? 0.16 : verdict.mood === 'happy' ? 0.08 : 0
  const streak = 1 + Math.min(5, save.stats.streak) * 0.04
  const rush = save.pace === 'rush' ? 1.25 : 1
  const tip = Math.round(full * rate * (0.5 + 0.5 * patience) * equipment(save).tips * streak * rush * tipBonus(save, drink.id) * (hints > 1 ? 0.9 : 1))
  const cost = Math.round(full * INGREDIENTS)
  return { price, cost, tip, net: price - cost + tip }
}

/** Records a served drink. The balance never drops below zero. */
export function bank(save: Save, drinkId: string, sale: Sale, verdict: Verdict): Save {
  const bright = verdict.mood === 'bright'
  const streak = verdict.mood === 'bright' || verdict.mood === 'happy' ? save.stats.streak + 1 : 0
  const week = save.week && themeOf(save)?.drinks?.fits(drinkById(drinkId)) ? { ...save.week, featured: (save.week.featured ?? 0) + 1 } : save.week
  return {
    ...save,
    ...(week ? { week } : {}),
    money: Math.max(0, save.money + sale.net),
    stats: {
      served: save.stats.served + 1,
      bright: save.stats.bright + (bright ? 1 : 0),
      earned: save.stats.earned + Math.max(0, sale.net),
      tips: save.stats.tips + sale.tip,
      best: { ...save.stats.best, [drinkId]: Math.max(save.stats.best[drinkId] ?? 0, verdict.score) },
      streak,
      longest: Math.max(save.stats.longest, streak),
    },
  }
}

export const recipePrice = (drink: Drink) => Math.round((100 + drink.day * 13) / 10) * 10

export const recipesForSale = (save: Save) => MENU.filter((d) => !save.recipes.includes(d.id) && d.day <= save.day)

export function buyRecipe(save: Save, id: string): Save | null {
  const price = recipePrice(drinkById(id))
  if (save.money < price || save.recipes.includes(id)) return null
  const board = save.board.length < BOARD_SIZE ? [...save.board, id] : [save.board[0]!, ...save.board.slice(2), id]
  return { ...save, money: save.money - price, recipes: [...save.recipes, id], board }
}

export function nextTier(save: Save, id: UpgradeId) {
  const next = upgradeById(id).tiers[tier(save, id)]
  return next && next.day <= save.day ? next : null
}

export const upgradesForSale = (save: Save) => UPGRADES.filter((u) => nextTier(save, u.id))

export function buyUpgrade(save: Save, id: UpgradeId): Save | null {
  const next = nextTier(save, id)
  if (!next || save.money < next.price) return null
  return { ...save, money: save.money - next.price, upgrades: { ...save.upgrades, [id]: tier(save, id) + 1 } }
}

export function buyDecor(save: Save, item: Decor): Save | null {
  if (save.money < item.price || save.decor.includes(item.id)) return null
  return place({ ...save, money: save.money - item.price, decor: [...save.decor, item.id] }, item.id)
}

/** Puts an owned piece in its slot, or clears the slot if that piece is already there. */
export function place(save: Save, id: string): Save {
  const [slot, style] = id.split(':') as [string, string]
  const placed = { ...save.placed }
  if (placed[slot] === style) delete placed[slot]
  else placed[slot] = style
  return { ...save, placed }
}

export function receiveGift(save: Save, id: string): Save {
  if (save.decor.includes(id)) return save
  const [slot] = id.split(':') as [string]
  const next = { ...save, decor: [...save.decor, id] }
  // A gift takes the place of what came with the shop, but never of something the player chose.
  const chosen = save.placed[slot] && !STARTING_DECOR.includes(`${slot}:${save.placed[slot]}`)
  return chosen ? next : place(next, id)
}

/** Shops from before the first room had furniture get theirs too. Anything already placed stays. */
export function furnish(save: Save): Save {
  const missing = STARTING_DECOR.filter((id) => !save.decor.includes(id))
  if (!missing.length) return save
  return { ...save, decor: [...save.decor, ...missing], placed: { ...Object.fromEntries(missing.map((id) => id.split(':') as [string, string])), ...save.placed } }
}

/** Puts a drink on the menu board or takes it off. Cha Yen always stays, so there is always something to sell. */
export function toggleBoard(save: Save, id: string): Save {
  if (id === 'cha-yen' || !save.recipes.includes(id)) return save
  if (save.board.includes(id)) return { ...save, board: save.board.filter((d) => d !== id) }
  return save.board.length < BOARD_SIZE ? { ...save, board: [...save.board, id] } : save
}
