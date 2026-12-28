import { registerSW } from 'virtual:pwa-register'

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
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
  update = registerSW({
    immediate: true,
    onOfflineReady: () => (pwa.offlineReady = true),
    // Never applied by itself: the player chooses when, between days.
    onNeedRefresh: () => (pwa.updateReady = true),
  })
}

export async function install() {
  await installPrompt?.prompt()
  installPrompt = null
  pwa.canInstall = false
}

export const applyUpdate = () => update?.(true)
