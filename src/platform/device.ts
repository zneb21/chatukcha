export type Tablet = 'ipad' | 'android' | 'computer'

export function detectTablet(nav: { userAgent: string; maxTouchPoints: number }): Tablet {
  // iPads introduce themselves as Macs, but Macs have no touch screen.
  if (/iPad|iPhone/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)) return 'ipad'
  return /Android/.test(nav.userAgent) ? 'android' : 'computer'
}

/** True inside the Android app, which is the same game packed into an APK. */
export const isAndroidApp = import.meta.env.MODE === 'android'

/** True when the game was opened from its icon and not in a browser tab. */
export const isInstalled = () =>
  isAndroidApp ||
  ['standalone', 'fullscreen'].some((mode) => matchMedia(`(display-mode: ${mode})`).matches) ||
  (navigator as { standalone?: boolean }).standalone === true

let lock: WakeLockSentinel | null = null
let wanted = false

/** Keeps the screen on while serving customers. */
export function keepAwake(on: boolean) {
  wanted = on
  if (on) void request()
  else void lock?.release().then(() => (lock = null))
}

async function request() {
  if (!wanted || document.hidden || (lock && !lock.released)) return
  try {
    lock = await navigator.wakeLock.request('screen')
  } catch {
    lock = null
  }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => void request())
