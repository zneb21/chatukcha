import { registerSW } from 'virtual:pwa-register'

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

const heard = new Set<() => void>()
/** Calls back when a new version has arrived. Returns a way to stop listening. */
export function onUpdate(tell: () => void) {
  heard.add(tell)
  return () => heard.delete(tell)
}

/** What the browser has told us about installing, offline use and updates. */
export const pwa = { offlineReady: false, updateReady: false, canInstall: false }
let installPrompt: InstallPrompt | null = null
let update: ((reload?: boolean) => Promise<void>) | null = null

export function startPwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt = event as InstallPrompt
    pwa.canInstall = true
  })
  window.addEventListener('appinstalled', () => (pwa.canInstall = false))
  pwa.offlineReady = Boolean(navigator.serviceWorker?.controller)
  let touched = false
  for (const kind of ['pointerdown', 'keydown'] as const) addEventListener(kind, () => (touched = true), { once: true, capture: true })
  update = registerSW({
    immediate: true,
    onOfflineReady: () => (pwa.offlineReady = true),
    // Before the first tap nothing can be lost, so a new version simply opens. After that the player chooses when.
    onNeedRefresh: () => {
      if (!touched) return void update?.(true)
      pwa.updateReady = true
      heard.forEach((tell) => tell())
    },
    onRegisteredSW: (_, saved) => {
      if (!saved) return
      // An installed game can stay open for weeks, so it looks again whenever you come back to it, and now and then while you play.
      const look = () => !document.hidden && navigator.onLine && void saved.update().catch(() => undefined)
      document.addEventListener('visibilitychange', look)
      addEventListener('online', look)
      setInterval(look, 30 * 60_000)
    },
  })
}

export async function install() {
  await installPrompt?.prompt()
  installPrompt = null
  pwa.canInstall = false
}

export const applyUpdate = () => update?.(true)
