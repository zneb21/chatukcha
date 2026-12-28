import { newSave, type Pace, type Save } from '../core/progress'
import { recall } from '../core/creation'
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

  async start() {
    const [saved, welcomed, ...slots] = await Promise.all([
      load<Partial<Settings>>('settings'),
      load<boolean>('welcomed'),
      ...Array.from({ length: SLOTS }, (_, i) => load<Slot>(`shop-${i}`)),
    ])
    Object.assign(settings, saved)
    this.welcomed = welcomed ?? false
    this.slots = slots.map((s) => s ?? null)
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
  keep() {
    this.save = { ...this.save, savedAt: Date.now() }
    return store(`shop-${this.slot}`, this.current)
  }

  async remove(slot: number) {
    this.slots[slot] = null
    await store(`shop-${slot}`, null)
  }

  async restore(slot: number, value: Slot) {
    this.slots[slot] = value
    await store(`shop-${slot}`, value)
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
