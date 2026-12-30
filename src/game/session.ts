import { furnish, newSave, type Pace, type Save } from '../core/progress'
import { recall } from '../core/creation'
import { asShop } from '../platform/backup'
import { isPhone } from '../platform/device'
import { load, revisionOf, save as store, storageStatus, writeShop, type Result } from '../platform/storage'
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
  /** Next unpaid cup in the current visit. Old saves begin at the first cup. */
  cup?: number
  good?: number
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

  private revisions: (number | null)[] = []
  private pending = Promise.resolve(true)
  private replacing = new Set<number>()
  private snapshots: string[] = []
  private hideNotice?: ReturnType<typeof setTimeout>

  private notify(result: Result | 'saving') {
    if (typeof document === 'undefined') return
    const status = document.getElementById('autosave')
    if (!status) return
    clearTimeout(this.hideNotice)
    status.dataset.state = result
    status.textContent = { saving: 'Saving...', saved: 'Shop saved', unavailable: 'Saving unavailable. Back up your shop.', conflict: 'Another tab changed this shop. Reopen to load it.' }[result]
    if (result === 'saved') this.hideNotice = setTimeout(() => { status.textContent = '' }, 1450)
  }

  async start() {
    await this.pending
    const [saved, welcomed] = await Promise.all([load<Partial<Settings>>('settings'), load<boolean>('welcomed')])
    // Phones start with the larger letters. The player's own choice always wins.
    settings.largeText = isPhone()
    Object.assign(settings, saved)
    this.welcomed = welcomed ?? false
    // A shop that cannot be read is replaced by its spare copy from the start of that day.
    this.slots = await Promise.all(Array.from({ length: SLOTS }, async (_, i) => {
      const primary = await load<Slot>('shop-' + i)
      this.revisions[i] = revisionOf(primary)
      const slot = asShop(primary) ?? asShop(await load('spare-' + i))
      if (slot) slot.save = furnish(slot.save)
      this.snapshots[i] = JSON.stringify(slot)
      return slot
    }))
    if (!storageStatus.working) this.notify('unavailable')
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

  /** Queue immutable snapshots. Never let a stale tab overwrite another tab's progress. */
  private persist(index: number, slot: Slot | null, replace = false) {
    // A visibility change during restore/delete must never queue the outgoing shop again.
    if (this.replacing.has(index)) return replace ? Promise.resolve(false) : this.pending
    const old = this.slots[index]
    if (slot) slot.save = { ...slot.save, savedAt: Math.max(Date.now(), (old?.save.savedAt ?? 0) + 1, (this.revisions[index] ?? 0) + 1) }
    const snapshot = structuredClone(slot)
    const run = async () => {
      this.notify('saving')
      const day = snapshot?.save.day
      const spare = replace || this.spare[index] !== day
      const result = await writeShop(index, this.revisions[index] ?? null, snapshot, spare)
      this.notify(result)
      if (result !== 'saved') {
        if (result === 'unavailable') storageStatus.working = false
        return false
      }
      this.revisions[index] = snapshot?.save.savedAt ?? null
      this.snapshots[index] = JSON.stringify(snapshot)
      if (spare) this.spare[index] = day
      if (replace) this.slots[index] = slot
      return true
    }
    if (replace) this.replacing.add(index)
    const result = this.pending.then(run).finally(() => {
      if (replace) this.replacing.delete(index)
    })
    this.pending = result
    return result
  }

  keep() {
    return this.persist(this.slot, this.current)
  }

  async keepNow() {
    if (!this.current || JSON.stringify(this.current) === this.snapshots[this.slot]) return this.pending
    return this.keep()
  }

  remove(slot: number) {
    return this.persist(slot, null, true)
  }

  restore(slot: number, value: Slot) {
    return this.persist(slot, value, true)
  }

  /** Shows the shop tour again the next time the last shop opens. */
  async replayTour() {
    const { latest } = this
    const slot = latest === null ? null : this.slots[latest]
    if (!slot || latest === null) return
    slot.save = { ...slot.save, lessons: slot.save.lessons.filter((l) => l === 'table' || l === 'ending') }
    await this.persist(latest, slot)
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
