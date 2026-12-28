import { expect, it } from 'vitest'
import { detectTablet } from './device'

it.each([
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 5, 'ipad'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 0, 'computer'],
  ['Mozilla/5.0 (Linux; Android 14; ELN-W09) AppleWebKit/537.36 Chrome/140 Safari/537.36', 10, 'android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', 10, 'computer'],
])('recognises %s', (userAgent, maxTouchPoints, tablet) => {
  expect(detectTablet({ userAgent, maxTouchPoints })).toBe(tablet)
})
