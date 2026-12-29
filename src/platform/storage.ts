/** A tiny key-value store on IndexedDB. If the browser refuses storage, values last until the page closes. */
const memory = new Map<string, unknown>()
let opening: Promise<IDBDatabase | null> | null = null

export const storageStatus = { working: true }

/** Safari sometimes never answers the first request. How long to wait for each, and how often to ask. */
const PATIENCE = 2000
const TRIES = 3

function open(): Promise<IDBDatabase | null> {
  opening ??= (async () => {
    for (let i = 0; i < TRIES; i++) {
      const db = await Promise.race([ask(), new Promise<undefined>((late) => setTimeout(late, PATIENCE))])
      if (db !== undefined) return db
    }
    storageStatus.working = false
    return null
  })()
  return opening
}

function ask(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('chatukcha', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('data')
      request.onsuccess = () => resolve(request.result)
      request.onerror = request.onblocked = () => {
        storageStatus.working = false
        resolve(null)
      }
    } catch {
      storageStatus.working = false
      resolve(null)
    }
  })
}

export async function load<T>(key: string): Promise<T | undefined> {
  const db = await open()
  if (!db) return memory.get(key) as T | undefined
  return new Promise((resolve) => {
    const request = db.transaction('data').objectStore('data').get(key)
    request.onsuccess = () => resolve(request.result as T | undefined)
    request.onerror = () => resolve(memory.get(key) as T | undefined)
  })
}

/** Resolves once the value is safely stored, and to false if it could not be. */
export async function save(key: string, value: unknown): Promise<boolean> {
  memory.set(key, value)
  const db = await open()
  if (!db) return false
  return new Promise((resolve) => {
    const transaction = db.transaction('data', 'readwrite')
    transaction.objectStore('data').put(value, key)
    transaction.oncomplete = () => resolve(true)
    transaction.onerror = transaction.onabort = () => {
      storageStatus.working = false
      resolve(false)
    }
  })
}

/** Asks the browser not to clear the game's data when the tablet runs low on space. */
export const keepData = () => void navigator.storage?.persist?.().catch(() => false)
