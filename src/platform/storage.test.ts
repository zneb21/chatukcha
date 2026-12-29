import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('lets the game start when the browser never answers, and says that saving is off', async () => {
  const open = vi.fn(() => ({}))
  vi.stubGlobal('indexedDB', { open })
  const { load, storageStatus } = await import('./storage')
  const loaded = load('settings')
  await vi.advanceTimersByTimeAsync(10_000)
  await expect(loaded).resolves.toBeUndefined()
  expect(open).toHaveBeenCalledTimes(3)
  expect(storageStatus.working).toBe(false)
})

it('asks again when the first request gets lost', async () => {
  const store = { get: () => { const r: { result: string; onsuccess?: () => void } = { result: 'found' }; queueMicrotask(() => r.onsuccess?.()); return r } }
  const db = { transaction: () => ({ objectStore: () => store }) }
  const open = vi.fn(() => {
    const request: { result: typeof db; onsuccess?: () => void } = { result: db }
    if (open.mock.calls.length > 1) queueMicrotask(() => request.onsuccess?.())
    return request
  })
  vi.stubGlobal('indexedDB', { open })
  const { load, storageStatus } = await import('./storage')
  const loaded = load('settings')
  await vi.advanceTimersByTimeAsync(3000)
  await expect(loaded).resolves.toBe('found')
  expect(storageStatus.working).toBe(true)
})
