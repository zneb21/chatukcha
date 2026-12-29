import { newer } from '../core/version'

/** The Android app looks here for its updates. The page next to it is the one friends get sent. */
const HOME = 'https://zneb21.github.io/chatukcha/android/'
const FILE = 'https://github.com/zneb21/chatukcha/releases/latest/download/cha-tuk-chak.apk'

/** Asks now, and whenever the player comes back to the game, whether a later app has been released. */
export function watchReleases(tell: () => void) {
  let told = false
  const look = async () => {
    if (told || document.hidden || !navigator.onLine) return
    try {
      const { version } = (await (await fetch(`${HOME}version.json`, { cache: 'no-store' })).json()) as { version: string }
      if (told || !newer(version, __APP_VERSION__)) return
      told = true
      tell()
    } catch {
      // Without a connection the game simply goes on.
    }
  }
  // The game has to be running before it can show the sign.
  setTimeout(() => void look(), 5000)
  document.addEventListener('visibilitychange', () => void look())
  addEventListener('online', () => void look())
}

/** The browser downloads the new app, and Android asks before it replaces this one. Saves stay. */
export const downloadRelease = () => location.assign(FILE)
