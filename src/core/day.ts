import { CAST } from '../content/cast'
import { FRIENDS } from '../content/friends'
import { ADDONS, drinkById, MINE } from '../content/menu'
import type { Bottom, Drink } from './drinks'
import { featured, themeOf } from './endless'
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

  /** The friends' table: one long Saturday order, once enough of them know the shop. */
  const table = (): Visit | null => {
    const met = [...FRIENDS, ...(FRIENDS.length ? CAST.filter((c) => c.id === 'zneb') : [])].filter((c) => (save.beats[c.id] ?? 0) > 0)
    if (save.day < TABLE_DAY || save.lessons.includes('table') || met.length < 3) return null
    const [first, ...rest] = met
    const orders = met.slice(0, 5).map((c) => order(drinkById(save.recipes.includes(c.usual) ? c.usual : 'cha-yen'), c))
    return { look: first!.id, who: first!, beat: null, orders, company: rest.map((c) => c.id) }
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

  // New recipes are ordered at least twice on their first day on sale.
  const fresh = save.recipes.filter((id) => save.board.includes(id) && !(id in save.stats.best) && id !== 'cha-yen')
  const wanted = random.shuffle(fresh.filter((id) => id !== MINE).flatMap((id) => [id, id]))
  // The festival drink is what people came for: every other guest asks for it on its first day.
  if (fresh.includes(MINE)) for (let i = 0; i < 4; i++) wanted.splice(Math.max(0, wanted.length - i * 2), 0, MINE)

  const met = everyone.filter((c) => !here.has(c.id) && (save.beats[c.id] ?? 0) > 0)
  const pals = random.shuffle(met.filter(isPal)).slice(0, 3).filter(() => random.chance(theme?.regulars ? 1 : 0.6))
  // The last ones in this list come first.
  const regulars = [...random.shuffle(met.filter((c) => !pals.includes(c))), ...pals]
  const crowd = random.shuffle(CROWD)
  const others: Visit[] = []
  for (let i = 0; stories.length + others.length < total; i++) {
    const regular = i % 5 < (theme?.regulars ? 4 : 2) ? regulars.pop() : undefined
    if (regular) others.push(visit(regular, null))
    else {
      const id = wanted.pop() ?? random.pick(themed.length && random.chance(0.6) ? themed : save.board)
      others.push({ look: crowd[i % crowd.length]!, who: null, beat: null, orders: [order(drinkById(id), null)] })
    }
  }
  // Stories are spread through the day, never back to back if it can be helped.
  const gap = total / Math.max(1, stories.length)
  stories.forEach((story, i) => others.splice(Math.min(others.length, Math.floor(i * gap + gap / 2)), 0, story))
  const party = table()
  if (party) others.splice(Math.floor(total / 2), 0, party)
  // Nobody is in two places at once.
  return others.filter((v) => v === party || !(party && (v.look === party.look || party.company!.includes(v.look)) && !v.beat)).slice(0, total)
}

/** Pals who sit at a table today. Whoever comes to the counter cannot sit down as well. */
export function seated(day: number, visits: readonly { look: string; company?: string[] | undefined }[]): string[] {
  const busy = new Set(visits.flatMap((v) => [v.look, ...(v.company ?? [])]))
  return new Random(day * 131).shuffle(PALS.filter((id) => !busy.has(id))).slice(0, 3)
}

export const WALK_IN_HELLO = ['Hi po!', 'Hello! First time here.', 'Pabili po!', 'Wow, ang ganda dito.', 'My friend sent me.', 'Is this the place from the video?', 'Good day!', 'It smells amazing in here.']
export const WALK_IN_HAPPY = ['Ang sarap!', 'Oh, that is good.', 'I am bringing everyone here.', 'Sulit!', 'Mm! Thank you!']
export const WALK_IN_CONFUSED = ['Uh, is this what I ordered?', 'Hmm. Parang iba po ito.', 'I think there was a mix-up.']
