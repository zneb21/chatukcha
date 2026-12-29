import { furnish, newSave, type Pace, type Save } from '../core/progress'
import { recall } from '../core/creation'
import { asShop } from '../platform/backup'
import { isPhone } from '../platform/device'
import { load, save as store } from '../platform/storage'
import { setMusicVolume, volume } from '../audio/audio'
import type { Order } from '../core/orders'

export interface Settings {
  music: number
  effects: number
  voices: number
  calm: boolean
  largeText: boolean
  leftHanded: boolean
  tapToPour: boolean
}

export const settings: Settings = { music: 0.5, effects: 0.8, voices: 0.7, calm: false, largeText: false, leftHanded: false, tapToPour: false }

export const SLOTS = 3
/** A day in progress, so closing the app never loses the customers already served. */
export interface Today {
  day: number
  visits: { look: string; who: string | null; beat: number | null; orders: Order[]; company?: string[] }[]
  next: number
  takings: Takings
}

export interface Takings {
  sales: number
  cost: number
  tips: number
  served: number
  bright: number
  bestScore: number
  bestDrink: string
}

export const noTakings = (): Takings => ({ sales: 0, cost: 0, tips: 0, served: 0, bright: 0, bestScore: 0, bestDrink: '' })

export interface Slot {
  save: Save
  today: Today | null
}

class Session {
  private at = 0
  slots: (Slot | null)[] = []
  welcomed = false
  /** The day each shop's spare copy was made on. */
  private spare: (number | undefined)[] = []

  async start() {
    const [saved, welcomed] = await Promise.all([load<Partial<Settings>>('settings'), load<boolean>('welcomed')])
    // Phones start with the larger letters. The player's own choice always wins.
    settings.largeText = isPhone()
    Object.assign(settings, saved)
    this.welcomed = welcomed ?? false
    // A shop that cannot be read is replaced by its spare copy from the start of that day.
    this.slots = await Promise.all(Array.from({ length: SLOTS }, async (_, i) => asShop(await load(`shop-${i}`)) ?? asShop(await load(`spare-${i}`))))
    for (const slot of this.slots) if (slot) slot.save = furnish(slot.save)
    applyVolumes()
  }

  get slot() {
    return this.at
  }
  set slot(value: number) {
    this.at = value
    recall(this.slots[value]?.save ?? null)
  }

  get current(): Slot {
    return this.slots[this.slot]!
  }
  get save(): Save {
    return this.current.save
  }
  set save(value: Save) {
    this.current.save = value
    recall(value)
  }

  /** The shop that was played last. */
  get latest(): number | null {
    let best: number | null = null
    this.slots.forEach((s, i) => {
      if (s && (best === null || s.save.savedAt > this.slots[best]!.save.savedAt)) best = i
    })
    return best
  }

  open(slot: number, name: string, shop: string, pace: Pace) {
    this.slot = slot
    this.slots[slot] = { save: newSave(name, shop, pace), today: null }
    return this.keep()
  }

  /** Writes the current shop to the tablet. */
  async keep() {
    this.save = { ...this.save, savedAt: Date.now() }
    const { slot, current } = this
    const stored = await store(`shop-${slot}`, current)
    // Once a day, after a good save, the spare copy catches up.
    if (stored && this.spare[slot] !== current.save.day) {
      this.spare[slot] = current.save.day
      await store(`spare-${slot}`, current)
    }
    return stored
  }

  /** Writes the shop as it is when the tablet switches to another app. */
  async keepNow() {
    if (this.slots[this.slot]) await store(`shop-${this.slot}`, this.current)
  }

  async remove(slot: number) {
    this.slots[slot] = null
    this.spare[slot] = undefined
    await Promise.all([store(`shop-${slot}`, null), store(`spare-${slot}`, null)])
  }

  async restore(slot: number, value: Slot) {
    this.slots[slot] = value
    this.spare[slot] = value.save.day
    await Promise.all([store(`shop-${slot}`, value), store(`spare-${slot}`, value)])
  }

  /** Shows the shop tour again the next time the last shop opens. */
  async replayTour() {
    const { latest } = this
    const slot = latest === null ? null : this.slots[latest]
    if (!slot) return
    slot.save = { ...slot.save, lessons: slot.save.lessons.filter((l) => l === 'table' || l === 'ending') }
    await store(`shop-${latest}`, slot)
  }

  welcome() {
    this.welcomed = true
    return store('welcomed', true)
  }
}

export const session = new Session()

export function applyVolumes() {
  volume.effects = settings.effects
  volume.voices = settings.voices
  setMusicVolume(settings.music)
}

export function keepSettings() {
  applyVolumes()
  return store('settings', { ...settings })
}

/** The font for sentences. Players can choose larger letters. */
export const textFont = () => (settings.largeText ? 'big' : 'small')
