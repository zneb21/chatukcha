import { LAST_DAY } from '../content/chapters'
import { drinkById } from '../content/menu'
import type { Drink } from './drinks'
import { Random } from './random'
import type { Save } from './progress'

/** After the festival there is no last day. Every week has a theme and a goal, and every goal that is met earns the shop a star. */
export interface Week {
  from: number
  served: number
  bright: number
  tips: number
  /** This week's theme. Shops saved before there were themes have none until their next week. */
  theme?: string
  /** Drinks served that belong to the theme. */
  featured?: number
}

export interface Theme {
  id: string
  name: string
  text: string
  /** Drinks people come for this week. They earn better tips, and the goal counts them. */
  drinks?: { called: string; fits: (drink: Drink) => boolean }
  /** More or fewer customers each day. */
  guests?: number
  /** All tips are multiplied by this. */
  tips?: number
  /** People who already have a story come by more often. */
  regulars?: boolean
  rain?: boolean
  music?: string
}

const series = (called: string, name: Drink['series']) => ({ called, fits: (d: Drink) => d.series === name })

export const THEMES: readonly Theme[] = [
  { id: 'classics', name: 'Throwback Week', text: 'Everybody wants what they drank as a kid.', drinks: series('classics', 'classics'), music: 'music-day' },
  { id: 'bus', name: 'Tour Bus Week', text: 'A bus full of tea lovers parks outside every day.', guests: 3, music: 'music-rush' },
  { id: 'cheesecake', name: 'Cheesecake Club', text: 'The cheesecake club is in town. They have badges.', drinks: series('cheesecake drinks', 'cheesecake') },
  { id: 'rain', name: 'Rainy Week', text: 'Fewer people come out in the rain. Those who do tip warmly.', guests: -2, tips: 1.5, rain: true, music: 'music-rain' },
  { id: 'fruit', name: 'Fruit Stand Week', text: 'The market is full of fruit, and so are the orders.', drinks: series('fruit drinks', 'fruit'), music: 'music-day' },
  { id: 'friends', name: 'Old Friends Week', text: 'The faces you know best keep dropping by.', regulars: true, tips: 1.15 },
  { id: 'green', name: 'Green Week', text: 'Somebody said green is lucky. Nobody checked.', drinks: { called: 'green teas', fits: (d) => d.recipe.base === 'green' || d.recipe.flavours.includes('matcha') } },
  { id: 'lantern', name: 'Lantern Week', text: 'The lanterns are back up, and people are in a giving mood.', tips: 1.3, music: 'music-festival' },
]

/** What the arcade calls the shop, by the number of stars it has. */
const RANKS: readonly [stars: number, name: string][] = [[40, 'Tea Royalty'], [25, 'City Landmark'], [15, 'Talk of the Town'], [8, 'Pride of the Arcade'], [4, 'Street Favourite'], [1, 'Rising Star'], [0, 'New Kid on the Street']]
export const rankFor = (stars: number) => RANKS.find(([from]) => stars >= from)![1]

export const isEndless = (save: Save) => save.day > LAST_DAY
export const starsOf = (save: Save) => save.stars ?? 0
const weekOf = (day: number) => Math.floor((day - LAST_DAY - 1) / 7)

export const themeOf = (save: Save): Theme | null => (isEndless(save) && THEMES.find((t) => t.id === save.week?.theme)) || null

/** Drinks that belong to this week's theme. The shop sells all it knows, also when there is no room for them on the board. */
export const featured = (save: Save) => {
  const wanted = themeOf(save)?.drinks
  return wanted ? save.recipes.filter((id) => wanted.fits(drinkById(id))) : []
}

/** Every theme comes round once before any of them returns. One that the shop has no recipes for is passed over. */
function themeFor(save: Save): Theme {
  const week = weekOf(save.day)
  const list = new Random(Math.floor(week / THEMES.length) * 977 + 5).shuffle([...THEMES])
  const at = week % THEMES.length
  const possible = (t: Theme) => t.id !== save.week?.theme && (!t.drinks || save.recipes.filter((id) => t.drinks!.fits(drinkById(id))).length >= 2)
  return [...list.slice(at), ...list.slice(0, at)].find(possible)!
}

const start = (save: Save): Week => ({ from: save.day, served: save.stats.served, bright: save.stats.bright, tips: save.stats.tips, theme: themeFor(save).id, featured: 0 })

/** The drink that earns better tips today. */
export const specialOf = (save: Save): string | null => (isEndless(save) ? new Random(save.day * 131 + 7).pick([...save.board].sort()) : null)

/** How much better this drink is tipped today. */
export function tipBonus(save: Save, id: string) {
  if (!isEndless(save)) return 1
  const theme = themeOf(save)
  return (specialOf(save) === id ? 1.5 : 1) * (theme?.tips ?? 1) * (theme?.drinks?.fits(drinkById(id)) ? 1.25 : 1) * (1 + Math.min(20, starsOf(save)) * 0.01)
}

/** Whether it rains today: all through the third chapter, and in some of the weeks after the festival. */
export const isRainy = (save: Save, day = save.day) => (day >= 16 && day <= 23) || (day > LAST_DAY && Boolean(themeOf(save)?.rain))

/** Goals grow with the shop, but stay within what one week can bring. */
function goalFor(save: Save, week: Week) {
  const stars = starsOf(save)
  const theme = THEMES.find((t) => t.id === week.theme)
  if (theme?.drinks) return { text: (n: number) => `Serve ${n} ${theme.drinks!.called}`, target: Math.min(36, 22 + stars), done: week.featured ?? 0 }
  if (theme?.tips) return { text: (n: number) => `Earn ₱${n.toLocaleString('en-US')} in tips`, target: Math.min(2400, 1200 + stars * 60), done: save.stats.tips - week.tips }
  return { text: (n: number) => `Brighten ${n} people`, target: Math.min(70, 40 + stars * 2), done: save.stats.bright - week.bright }
}

export const rewardFor = (stars: number) => Math.min(5000, 1500 + stars * 250)

export function goalOf(save: Save) {
  if (!isEndless(save)) return null
  const goal = goalFor(save, save.week ?? start(save))
  return { text: goal.text(goal.target), done: Math.min(goal.target, Math.round(goal.done)), target: goal.target, daysLeft: 7 - ((save.day - LAST_DAY - 1) % 7) }
}

/** Run each morning: starts a new week when it is time, and pays for a goal that was met in the last one. */
export function turnWeek(save: Save): { save: Save; reward: number; begins: boolean } {
  if (!isEndless(save)) return { save, reward: 0, begins: false }
  if (!save.week) return { save: { ...save, week: start(save) }, reward: 0, begins: true }
  if (weekOf(save.week.from) === weekOf(save.day)) return { save, reward: 0, begins: save.week.from === save.day }
  const goal = goalFor(save, save.week)
  const met = goal.done >= goal.target
  const reward = met ? rewardFor(starsOf(save)) : 0
  return { save: { ...save, money: save.money + reward, stars: starsOf(save) + (met ? 1 : 0), week: start(save) }, reward, begins: true }
}

/** Every four weeks everybody comes back for another photograph. The first one is the last night of the festival. */
export function photoDue(save: Save): string | null {
  if (!isEndless(save)) return null
  const count = Math.floor((save.day - LAST_DAY - 1) / 28)
  const lesson = count ? `photo-${count}` : 'ending'
  return save.lessons.includes(lesson) ? null : lesson
}
