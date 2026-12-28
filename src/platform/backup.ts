import type { Slot } from '../game/session'

const KIND = 'cha-tuk-chak-save'

/** Offers the shop as a file, through the tablet's share sheet where there is one. */
export async function exportShop(slot: Slot) {
  const name = `${slot.save.shop.replace(/[^\w ]/g, '').trim() || 'shop'}-day-${slot.save.day}.json`
  const file = new File([JSON.stringify({ kind: KIND, ...slot })], name, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {})
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

/** Checks that a file really is a shop before it replaces anything. */
export function readShop(text: string): Slot | null {
  try {
    const data = JSON.parse(text) as Partial<Slot> & { kind?: string }
    const s = data.save
    const fine = data.kind === KIND && s?.version === 1 && typeof s.day === 'number' && s.day >= 1 && typeof s.money === 'number' && Array.isArray(s.recipes) && s.recipes.includes('cha-yen') && Array.isArray(s.board) && Array.isArray(s.decor) && typeof s.placed === 'object' && typeof s.stats === 'object'
    return fine ? { save: s, today: data.today ?? null } : null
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
