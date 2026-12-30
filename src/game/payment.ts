import { characterById, remember } from '../core/day'
import type { Drink } from '../core/drinks'
import type { Order } from '../core/orders'
import type { Verdict } from '../core/scoring'
import { bank, receiveGift, sell, type Save } from '../core/progress'
import type { Today } from './session'

/** All counters must agree before the first autosave, even if the player closes during the reaction. */
export function recordSale(save: Save, today: Today, order: Order, drink: Drink, verdict: Verdict, patience: number, hints: number) {
  const sale = sell(save, drink, order.wish.size, order.wish.addon, verdict, patience, hints)
  const bright = verdict.mood === 'bright'
  if (order.event && bright) {
    const bonus = order.event === 'festival' ? 100 : 50
    sale.tip += bonus
    sale.net += bonus
  }
  const { takings } = today
  takings.sales += sale.price
  takings.cost += sale.cost
  takings.tips += sale.tip
  takings.served++
  if (bright) takings.bright++
  if (verdict.score > takings.bestScore) Object.assign(takings, { bestScore: verdict.score, bestDrink: drink.id })
  const next = settleCup(bank(save, drink.id, sale, verdict), today, verdict.mood === 'happy' || bright)
  return { sale, save: next }
}

/** Commit a paid cup, friendship, gift and queue position in the same save as its sale. */
export function settleCup(save: Save, today: Today, happy: boolean): Save {
  const visit = today.visits[today.next]!
  const paid = (today.cup ?? 0) + 1
  const good = (today.good ?? 0) + Number(happy)
  if (paid < visit.orders.length) {
    today.cup = paid
    today.good = good
    return save
  }
  const allHappy = good === paid
  const who = visit.who && characterById(visit.who)
  if (who) {
    save = remember(save, [who.id, ...(visit.company ?? [])], allHappy)
    const beat = visit.beat !== null && who.story[visit.beat]
    if (allHappy && beat && (save.beats[who.id] ?? 0) === visit.beat) {
      save = { ...save, beats: { ...save.beats, [who.id]: visit.beat! + 1 } }
      if (beat.gift) save = receiveGift(save, beat.gift)
    }
  }
  if (visit.company?.length && !save.lessons.includes('table')) save = { ...save, lessons: [...save.lessons, 'table'] }
  today.next++
  today.cup = 0
  today.good = 0
  return today.next === today.visits.length ? { ...save, day: save.day + 1 } : save
}
