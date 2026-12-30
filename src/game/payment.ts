import { characterById, remember } from '../core/day'
import { receiveGift, type Save } from '../core/progress'
import type { Today } from './session'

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
