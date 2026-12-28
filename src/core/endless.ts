import { LAST_DAY } from '../content/chapters'
import { Random } from './random'
import type { Save } from './progress'

/** After the festival the shop stays open, with a special every day and a goal every week. */
export interface Week {
  from: number
  served: number
  bright: number
  tips: number
}

interface Goal {
  text: (target: number) => string
  stat: 'served' | 'bright' | 'tips'
  target: number
}

const GOALS: readonly Goal[] = [
  { text: (n) => `Brighten ${n} people`, stat: 'bright', target: 60 },
  { text: (n) => `Serve ${n} drinks`, stat: 'served', target: 90 },
  { text: (n) => `Earn ₱${n.toLocaleString('en-US')} in tips`, stat: 'tips', target: 1800 },
]
export const GOAL_REWARD = 1500

export const isEndless = (save: Save) => save.day > LAST_DAY

/** The drink that earns better tips today. */
export function specialOf(save: Save): string | null {
  return isEndless(save) ? new Random(save.day * 131 + 7).pick([...save.board].sort()) : null
}

const weekOf = (day: number) => Math.floor((day - LAST_DAY - 1) / 7)
const start = (save: Save): Week => ({ from: save.day, served: save.stats.served, bright: save.stats.bright, tips: save.stats.tips })

export function goalOf(save: Save) {
  if (!isEndless(save)) return null
  const goal = GOALS[weekOf(save.day) % GOALS.length]!
  const begun = save.week ?? start(save)
  const done = Math.min(goal.target, Math.round(save.stats[goal.stat] - begun[goal.stat]))
  return { text: goal.text(goal.target), done, target: goal.target, daysLeft: 7 - ((save.day - LAST_DAY - 1) % 7) }
}

/** Run each morning: starts a new week when it is time, and pays for a goal that was met in the last one. */
export function turnWeek(save: Save): { save: Save; reward: number } {
  if (!isEndless(save)) return { save, reward: 0 }
  if (!save.week) return { save: { ...save, week: start(save) }, reward: 0 }
  if (weekOf(save.week.from) === weekOf(save.day)) return { save, reward: 0 }
  const goal = GOALS[weekOf(save.week.from) % GOALS.length]!
  const reward = save.stats[goal.stat] - save.week[goal.stat] >= goal.target ? GOAL_REWARD : 0
  return { save: { ...save, money: save.money + reward, week: start(save) }, reward }
}
