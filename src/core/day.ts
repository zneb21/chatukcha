import { CAST } from '../content/cast'
import { FRIENDS } from '../content/friends'
import { ADDONS, drinkById, MINE } from '../content/menu'
import type { Bottom, Drink } from './drinks'
import { featured, goalOf, specialOf, themeOf } from './endless'
import { writeOrder, type Order } from './orders'
import type { Save } from './progress'
import { Random } from './random'
import type { Beat, Character } from './story'

export interface Visit {
  /** Which picture to show. */
  look: string
  who: Character | null
  beat: Beat | null
  orders: Order[]
  /** Friends who came along. Each of them asks for one of the orders after the first. */
  company?: string[]
}

/** Everyday customers without a story. */
export const CROWD = ['crowd-1', 'crowd-2', 'crowd-3', 'crowd-4', 'crowd-5', 'crowd-6', 'crowd-7', 'crowd-8', 'crowd-9', 'crowd-10', 'crowd-11', 'crowd-12']

const everyone: readonly Character[] = [...CAST, ...FRIENDS]
/** People who come by more often than others: whoever made the game, and their friends. */
export const PALS: readonly string[] = ['zneb', ...FRIENDS.map((c) => c.id)]
const isPal = (c: Character) => PALS.includes(c.id)
export const characterById = (id: string) => everyone.find((c) => c.id === id)
export const allCharacters = () => everyone

export const TABLE_DAY = 30
export const customersOn = (day: number) => Math.min(14, 6 + Math.floor(((day - 1) * 8) / 39))
/** The number of people coming today. */
export const customersFor = (save: Save) => customersOn(save.day) + (themeOf(save)?.guests ?? 0)

/** The next story visit of a character, if it is time and the shop sells what they came for. */
export function dueBeat(save: Save, who: Character): Beat | null {
  const beat = who.story[save.beats[who.id] ?? 0]
  return beat && beat.day <= save.day && (!beat.drink || save.recipes.includes(beat.drink)) ? beat : null
}

/** Only count a group once. Old saves have a lower bound from story visits. */
export function friendship(save: Save, id: string) {
  const seen = save.beats[id] ?? 0
  return save.customers?.[id] ?? { visits: seen, happy: seen, last: 0 }
}

export function usualReaction(save: Save, who: Character | null, requested: string, served: string, bright: boolean, hints: number) {
  if (!who || !bright || hints || requested !== who.usual || served !== who.usual) return null
  return friendship(save, who.id).visits > 0 ? who.remembered : null
}

export function remember(save: Save, ids: string[], happy: boolean): Save {
  const customers = { ...save.customers }
  for (const id of new Set(ids)) {
    const old = friendship(save, id)
    customers[id] = { visits: old.visits + 1, happy: old.happy + Number(happy), last: save.day }
  }
  return { ...save, customers }
}

/** Plans a day's customers. The same save always gives the same day. */
export function planDay(save: Save): Visit[] {
  const random = new Random(save.day * 7919 + save.name.length * 31 + save.recipes.length)
  const board = save.board.map(drinkById)
  const addons = (Object.keys(ADDONS) as Bottom[]).filter((a) => ADDONS[a].day <= save.day)
  const order = (drink: Drink, who: Character | null, style?: 'direct') =>
    writeOrder({ drink, board: [...board, drink], day: save.day, random, addons, addonName: (a) => ADDONS[a].name, who: who ?? undefined, style })

  const total = customersFor(save)
  const theme = themeOf(save)
  const themed = featured(save)
  const visit = (who: Character, beat: Beat | null): Visit => {
    const drink = drinkById(beat?.drink ?? (save.recipes.includes(who.usual) ? who.usual : random.pick(save.board)))
    // Story lines already set the scene, so the order itself stays easy to follow.
    const orders = [order(drink, who, beat && save.day < 20 ? 'direct' : undefined)]
    if (who.group && save.day >= 24) for (let i = 1; i < who.group; i++) orders.push(order(drinkById(random.pick(save.board)), null))
    return { look: who.id, who, beat, orders }
  }

  if (save.day === 1) {
    // P'Nok always comes first, then the pals. Whoever does not fit in comes tomorrow.
    const [first, ...rest] = everyone.filter((c) => c.story[0]?.day === 1)
    return [first!, ...rest.filter(isPal), ...rest.filter((c) => !isPal(c))].slice(0, total).map((c) => visit(c, c.story[0]!))
  }

  const due = everyone.map((c) => [c, dueBeat(save, c)] as const).filter((x): x is readonly [Character, Beat] => x[1] !== null)
  // The oldest promises come first; the last night welcomes everybody.
  due.sort((a, b) => a[1].day - b[1].day)
  const stories = due.slice(0, save.day === 40 ? 8 : 4).map(([c, b]) => visit(c, b))
  const here = new Set(stories.map((v) => v.look))
  const met = everyone.filter((c) => !here.has(c.id) && (save.beats[c.id] ?? 0) > 0)
  // Shuffle ties, then favour the least recently seen friends.
  const rotate = (people: Character[]) => random.shuffle(people).sort((a, b) =>
    friendship(save, a.id).last - friendship(save, b.id).last || friendship(save, a.id).visits - friendship(save, b.id).visits)
  const friends = rotate(met.filter((c) => FRIENDS.includes(c)))
  const regulars = random.shuffle(met.filter((c) => !FRIENDS.includes(c)))
  const others: Visit[] = []
  const slots = total - stories.length
  if (save.day >= TABLE_DAY && !save.lessons.includes('table') && friends.length >= 3 && slots) {
    const guests = friends.splice(0, 5)
    const first = guests[0]!
    const orders = guests.map((c) => order(drinkById(save.recipes.includes(c.usual) ? c.usual : 'cha-yen'), c))
    others.push({ look: first.id, who: first, beat: null, company: guests.slice(1).map((c) => c.id), orders })
  } else if (slots && friends.length && !stories.some((v) => v.who && FRIENDS.includes(v.who))) {
    others.push(visit(friends.shift()!, null))
  }

  // Reserve real orders for the advertised special and a fair share of this week's goal.
  const crowd = random.shuffle(CROWD)
  const walkIn = (id: string) => {
    const look = crowd.pop()
    if (look && others.length < slots) others.push({ look, who: null, beat: null, orders: [order(drinkById(id), null)] })
  }
  const planned = () => [...stories, ...others].flatMap((v) => v.orders.map((o) => o.wish.drinkId))
  const special = specialOf(save)
  if (special && !planned().includes(special)) walkIn(special)
  const goal = goalOf(save)
  if (goal && themed.length) {
    const need = Math.ceil((goal.target - goal.done) / goal.daysLeft) - planned().filter((id) => themed.includes(id)).length
    for (let i = 0; i < Math.min(slots, need); i++) walkIn(random.pick(themed))
  }
  const fresh = random.shuffle(save.board.filter((id) => !(id in save.stats.best) && id !== 'cha-yen'))
  fresh.sort((a, b) => Number(b === MINE) - Number(a === MINE))
  for (const id of fresh) {
    const count = (id === MINE ? 4 : 2) - planned().filter((item) => item === id).length
    for (let i = 0; i < count && others.length < slots; i++) walkIn(id)
  }
  // Keep walk-ins, friends and neighbourhood regulars in the rotation.
  for (let i = 0; others.length < slots; i++) {
    const local = i % 5 < (theme?.regulars ? 4 : 2) || !crowd.length
    const regular = local && (i % 2 ? regulars.shift() ?? friends.shift() : friends.shift() ?? regulars.shift())
    if (regular) others.push(visit(regular, null))
    else {
      if (!crowd.length) crowd.push(...random.shuffle(CROWD))
      walkIn(random.pick(themed.length && random.chance(0.6) ? themed : save.board))
    }
  }
  // An occasional visitor pays a bonus for a bright cup. Keep story dialogue intact.
  const guest = others.find((v) => !v.who)
  if (guest && save.day >= 7 && (save.day % 7 === 0 || random.chance(0.09))) {
    const rare = save.creation && save.board.includes(MINE) && save.day % 7 === 0
    if (rare) guest.orders.push(order(drinkById(MINE), null, 'direct'))
    guest.orders.at(-1)!.event = rare ? 'festival' : 'lucky'
  }
  const queue = random.shuffle(others)
  const gap = total / Math.max(1, stories.length)
  stories.forEach((story, i) => queue.splice(Math.min(queue.length, Math.floor(i * gap + gap / 2)), 0, story))
  return queue
}

export const WALK_IN_HELLO = ['Hi po!', 'Hello! First time here.', 'Pabili po!', 'Wow, ang ganda dito.', 'My friend sent me.', 'Is this the place from the video?', 'Good day!', 'It smells amazing in here.']
export const WALK_IN_HAPPY = ['Ang sarap!', 'Oh, that is good.', 'I am bringing everyone here.', 'Sulit!', 'Mm! Thank you!']
export const WALK_IN_CONFUSED = ['Uh, is this what I ordered?', 'Hmm. Parang iba po ito.', 'I think there was a mix-up.']
