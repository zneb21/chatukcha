import { ADDONS, MENU, MINE } from '../content/menu'
import { DECOR, STARTING_DECOR } from '../content/decor'
import { UPGRADES } from '../content/upgrades'
import { CHOICES, flavoursFor, foamsFor, insidesFor, toDrink } from '../core/creation'
import { characterById, CROWD } from '../core/day'
import { BOARD_SIZE, type Save } from '../core/progress'
import { THEMES } from '../core/endless'
import { fitsWish } from '../core/orders'
import type { Slot, Today } from '../game/session'
import { giveFile } from './files'
import { revisionOf } from './storage'

const KIND = 'cha-tuk-chak-save'

/** Offers the shop as a file, so it can move to another tablet. */
export function exportShop(slot: Slot) {
  const name = `${slot.save.shop.replace(/[^\w ]/g, '').trim() || 'shop'}-day-${slot.save.day}.json`
  return giveFile(name, new Blob([JSON.stringify({ kind: KIND, ...slot })], { type: 'application/json' }))
}

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const word = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 512
const record = (v: unknown) => v !== null && typeof v === 'object' && !Array.isArray(v)
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(word)
const unique = (arr: string[]) => new Set(arr).size === arr.length
const looks = (id: string) => CROWD.includes(id) || Boolean(characterById(id))

function validSave(s: Save) {
  if (!record(s) || s.version !== 1 || !count(s.day) || !s.day || !count(s.money) || revisionOf({ save: s }) === null) return false
  if (!word(s.name) || !word(s.shop) || !['cozy', 'standard', 'rush'].includes(s.pace)) return false
  if (!strings(s.lessons) || !strings(s.decor) || !record(s.placed) || !record(s.upgrades) || !record(s.beats)) return false
  if (!s.decor.every((id) => STARTING_DECOR.includes(id) || DECOR.some((item) => item.id === id)) || !Object.entries(s.placed).every(([slot, style]) => word(style) && s.decor.includes(slot + ':' + style))) return false
  if (!Object.entries(s.upgrades).every(([id, n]) => count(n) && UPGRADES.some((u) => u.id === id && n <= u.tiers.length))) return false
  if (!Object.entries(s.beats).every(([id, n]) => count(n) && n <= (characterById(id)?.story.length ?? -1))) return false
  if (s.customers !== undefined && (!record(s.customers) || !Object.entries(s.customers).every(([id, h]) => characterById(id) && record(h) && count(h.visits) && count(h.last) && count(h.happy) && h.happy <= h.visits))) return false
  const c = s.creation
  if (c != null && (!record(c) || !word(c.name) || !CHOICES.base.includes(c.base) ||
    (c.flavour !== null && !flavoursFor(c.base).includes(c.flavour)) || (c.foam !== null && !foamsFor(c.base).includes(c.foam)) ||
    (c.inside !== null && !insidesFor(c.base).includes(c.inside)) || (c.top !== null && !CHOICES.tops.includes(c.top)))) return false
  if (!strings(s.recipes) || !s.recipes.includes('cha-yen') || !unique(s.recipes) || !s.recipes.every((id) => id === MINE ? Boolean(c) : MENU.some((d) => d.id === id))) return false
  if (!strings(s.board) || !unique(s.board) || !s.board.includes('cha-yen') || s.board.length > BOARD_SIZE || !s.board.every((id) => s.recipes.includes(id))) return false
  const st = s.stats
  if (!record(st) || !record(st.best) || ![st.served, st.bright, st.earned, st.tips, st.streak, st.longest].every(count)) return false
  if (!Object.entries(st.best).every(([id, n]) => s.recipes.includes(id) && count(n) && n <= 100)) return false
  const w = s.week
  if (w !== undefined && (!record(w) || ![w.from, w.served, w.bright, w.tips, w.featured ?? 0].every(count) || (w.theme !== undefined && !THEMES.some((t) => t.id === w.theme)))) return false
  return s.stars === undefined || count(s.stars)
}

function validDay(s: Save, t: Today) {
  if (!record(t) || !count(t.day) || !Array.isArray(t.visits) || !t.visits.length || t.visits.length > 40 || !count(t.next) || t.next > t.visits.length) return false
  if (t.day + Number(t.next === t.visits.length) !== s.day) return false
  const a = t.takings
  if (!record(a) || ![a.sales, a.cost, a.tips, a.served, a.bright, a.bestScore].every(count) || (a.bestDrink !== '' && !s.recipes.includes(a.bestDrink))) return false
  if (!count(t.cup ?? 0) || !count(t.good ?? 0) || (t.good ?? 0) > (t.cup ?? 0)) return false
  if (t.next === t.visits.length && t.cup) return false
  const lookup = (id: string) => id === MINE && s.creation ? toDrink(s.creation) : MENU.find((d) => d.id === id)
  for (const [index, v] of t.visits.entries()) {
    if (!record(v) || !looks(v.look) || (v.who !== null && (!characterById(v.who) || v.look !== v.who))) return false
    if (v.beat !== null && (!v.who || !count(v.beat) || !characterById(v.who)?.story[v.beat])) return false
    if (v.company !== undefined && (!v.who || !strings(v.company) || !unique([v.who, ...v.company]) || !v.company.every(characterById))) return false
    if (!Array.isArray(v.orders) || !v.orders.length || v.orders.length > 10 || (index === t.next && (t.cup ?? 0) >= v.orders.length)) return false
    // The old friends' table could list nine guests for only five paid cups.
    if (v.company?.length && v.orders.length === 5 && v.company.length > 4) v.company = v.company.slice(0, 4)
    if (v.company?.length && v.company.length + 1 !== v.orders.length) return false
    for (const o of v.orders) {
      if (!record(o) || !word(o.text) || !word(o.plain) || !word(o.clearer) || !strings(o.also) || !o.also.every((id) => s.recipes.includes(id))) return false
      if (!['direct', 'taglish', 'describe', 'mood', 'riddle'].includes(o.style) || (o.event !== undefined && !['lucky', 'festival'].includes(o.event))) return false
      const w = o.wish
      if (!record(w) || !s.recipes.includes(w.drinkId) || !['R', 'L', 'T'].includes(w.size) || !lookup(w.drinkId)?.prices[w.size]) return false
      if (!['zero', 'lite', 'signature'].includes(w.sugar) || !['less', 'none', 'regular'].includes(w.ice) || (w.addon !== undefined && (!word(w.addon) || !Object.hasOwn(ADDONS, w.addon)))) return false
      if (w.noDairy !== undefined && typeof w.noDairy !== 'boolean') return false
      // Keep v1.0.4 queues playable without allowing an unpriced alternative.
      o.also = o.also.filter((id) => fitsWish(lookup(id)!, w))
    }
  }
  return true
}

/** Validate both imports and IndexedDB records before attempting to render them. */
export function asShop(value: unknown): Slot | null {
  const data = value as Partial<Slot> | null
  const s = data?.save
  if (!s || !validSave(s) || (data?.today != null && !validDay(s, data.today))) return null
  return { save: s, today: data?.today ?? null }
}

/** Reads a backup file before it replaces anything. */
export function readShop(text: string): Slot | null {
  try {
    const data = JSON.parse(text) as { kind?: string } | null
    return data?.kind === KIND ? asShop(data) : null
  } catch {
    return null
  }
}

export function pickFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = () => void (input.files?.[0]?.text().then(resolve) ?? resolve(null))
    input.oncancel = () => resolve(null)
    input.click()
  })
}
