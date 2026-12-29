import { registerSW } from 'virtual:pwa-register'
import { TUNES } from '../game/files'
import { downloadRelease, watchReleases } from './apk'
import { isAndroidApp } from './device'

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

const heard = new Set<() => void>()
/** Calls back when a new version has arrived. Returns a way to stop listening. */
export function onUpdate(tell: () => void) {
  heard.add(tell)
  return () => heard.delete(tell)
}

/** How far the game has come with moving onto the tablet: not at all here, on its way, or able to open without a connection. */
type Saved = 'never' | 'saving' | 'saved'
/** What the browser has told us about installing, offline use and updates. */
export const pwa: { saved: Saved; updateReady: boolean; canInstall: boolean } = { saved: 'never', updateReady: false, canInstall: false }
const kept = new Set<() => void>()
/** Calls back once, when the game has just been saved for the first time. */
export const onSaved = (tell: () => void) => void kept.add(tell)
let installPrompt: InstallPrompt | null = null
let update: ((reload?: boolean) => Promise<void>) | null = null

export function startPwa() {
  // The app is not a website, so it has its own way to hear about new versions.
  if (isAndroidApp) {
    watchReleases(() => {
      pwa.updateReady = true
      heard.forEach((tell) => tell())
    })
    return
  }
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt = event as InstallPrompt
    pwa.canInstall = true
  })
  window.addEventListener('appinstalled', () => (pwa.canInstall = false))
  const worker = navigator.serviceWorker as ServiceWorkerContainer | undefined
  if (worker?.controller) pwa.saved = 'saved'
  // Asks the browser not to clear the game away when space runs low.
  void navigator.storage?.persist?.().catch(() => false)
  let touched = false
  for (const kind of ['pointerdown', 'keydown'] as const) addEventListener(kind, () => (touched = true), { once: true, capture: true })
  update = registerSW({
    immediate: true,
    // Before the first tap nothing can be lost, so a new version simply opens. After that the player chooses when.
    onNeedRefresh: () => {
      if (!touched) return void update?.(true)
      pwa.updateReady = true
      heard.forEach((tell) => tell())
    },
    onRegisteredSW: (address, saved) => {
      if (!saved || !worker) return
      if (pwa.saved === 'never') pwa.saved = 'saving'
      const done = () => {
        const first = pwa.saved !== 'saved'
        pwa.saved = 'saved'
        if (first) kept.forEach((tell) => tell())
        void saveTunes()
      }
      if (worker.controller) done()
      else worker.addEventListener('controllerchange', done, { once: true })
      // One lost file ends the whole delivery. What did arrive is kept, so asking again only fetches the rest.
      const again = () => {
        if (pwa.saved !== 'saving' || saved.installing || saved.waiting || saved.active || !navigator.onLine) return
        void worker.register(address, { scope: saved.scope }).catch(() => undefined)
      }
      setInterval(again, 8000)
      addEventListener('online', () => (pwa.saved === 'saved' ? void saveTunes() : again()))
      // An installed game can stay open for weeks, so it looks again whenever you come back to it, and now and then while you play.
      const look = () => !document.hidden && navigator.onLine && void saved.update().catch(() => undefined)
      document.addEventListener('visibilitychange', look)
      addEventListener('online', look)
      setInterval(look, 30 * 60_000)
    },
  })
}

/** Fetches every tune once, one after the other. The service worker keeps them. */
async function saveTunes() {
  for (const tune of TUNES) {
    if (!navigator.onLine) return
    if (await caches.match(tune)) continue
    await fetch(tune, { priority: 'low' }).then((reply) => reply.arrayBuffer()).catch(() => undefined)
  }
}

export async function install() {
  await installPrompt?.prompt()
  installPrompt = null
  pwa.canInstall = false
}

export const applyUpdate = () => (isAndroidApp ? downloadRelease() : void update?.(true))
