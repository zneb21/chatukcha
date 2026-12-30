import { DECOR } from '../content/decor'
import { drinkById } from '../content/menu'
import { planDay, remember } from './day'
import { bank, buyDecor, buyRecipe, buyUpgrade, newSave, receiveGift, recipesForSale, sell, upgradesForSale, type Save } from './progress'
import { turnWeek } from './endless'
import { Random } from './random'
import { moodFor, type Verdict } from './scoring'

export const verdict = (score: number): Verdict => ({ score, mood: moodFor(score), flaw: null })

/** Plays the forty days of the story, or as many as asked, the way a person of a given skill would. */
export function play(average: number, spread: number, days = 40) {
  const random = new Random(average)
  let save: Save = newSave('Test', 'Shop', 'standard')
  let latest = 0
  let drySpell = 0
  let longestDry = 0
  /** Money earned on each day, and recipes owned at the end of it. */
  const log: number[] = []
  const recipes: number[] = []
  const themes: string[] = []
  let missed = 0
  while (save.day <= days) {
    const week = turnWeek(save)
    if (week.begins) {
      if (save.week && !week.reward) missed++
      themes.push(week.save.week!.theme!)
    }
    save = week.save
    const before = save.money
    for (const { who, beat, orders, company } of planDay(save)) {
      for (const { wish } of orders) {
        const drink = drinkById(wish.drinkId)
        const v = verdict(Math.max(0, Math.min(100, average + (random.next() - 0.5) * 2 * spread)))
        save = bank(save, drink.id, sell(save, drink, wish.size, wish.addon, v, 0.7, 0), v)
      }
      if (who) save = remember(save, [who.id, ...(company ?? [])], true)
      if (company) save.lessons.push('table')
      if (who && beat) {
        save = { ...save, beats: { ...save.beats, [who.id]: (save.beats[who.id] ?? 0) + 1 } }
        if (beat.gift) save = receiveGift(save, beat.gift)
      }
    }
    log.push(save.money - before)
    save = { ...save, day: save.day + 1 }
    let bought = false
    const spend = (next: Save | null) => {
      if (next) {
        save = next
        bought = true
      }
    }
    for (const d of recipesForSale(save)) spend(buyRecipe(save, d.id))
    for (const u of upgradesForSale(save)) spend(buyUpgrade(save, u.id))
    for (const d of DECOR) if (d.day <= save.day && !save.decor.includes(d.id) && !save.placed[d.slot]) spend(buyDecor(save, d))
    // With the basics covered, spare money goes into other styles, one a day.
    const style = DECOR.find((d) => d.day <= save.day && !save.decor.includes(d.id) && d.price < save.money * 0.7)
    if (style) spend(buyDecor(save, style))
    for (const id of save.recipes) latest = Math.max(latest, 0, id in save.stats.best ? 0 : save.day - drinkById(id).day)
    recipes.push(save.recipes.length)
    drySpell = bought ? 0 : drySpell + 1
    longestDry = Math.max(longestDry, drySpell)
  }
  return { save, log, recipes, latest, longestDry, themes, missed }
}
