import { describe, expect, it } from 'vitest'
import { ART, clearOfClock, fitViewport, SAFE } from './viewport'

describe('fitViewport', () => {
  it.each([
    ['iPad A16', 2360, 1640, 4, 590, 410],
    ['Honor Pad X9', 2000, 1200, 3, 667, 400],
    ['Full HD laptop', 1920, 1080, 3, 640, 360],
  ])('fits the %s', (_, width, height, scale, artWidth, artHeight) => {
    expect(fitViewport(width, height)).toEqual({ scale, width: artWidth, height: artHeight })
  })

  it.each([
    ['Honor Pad X9 in a browser tab', 2000, 1040, 2, 1040 / 360],
    ['iPhone under a browser bar', 2532, 1020, 3, 1020 / 360],
    ['iPhone from its icon', 2532, 1170, 3, 3],
    ['small laptop window', 1366, 650, 1, 650 / 360],
    ['desktop window', 1920, 970, 1, 2],
  ])('gives the %s a comfortable size', (_, width, height, density, scale) => {
    const view = fitViewport(width, height, density)
    expect(view.scale).toBeCloseTo(scale)
    expect(view.height).toBeGreaterThanOrEqual(SAFE.height)
    expect(view.width).toBeGreaterThanOrEqual(SAFE.width)
  })

  it('never shows more than the painted area', () => {
    const phone = fitViewport(2622, 1206)
    expect(phone.width).toBe(ART.width)
    expect(phone.height).toBeLessThanOrEqual(ART.height)
  })

  it('always shows the safe area once the screen can hold it', () => {
    for (let width = 610; width < 4000; width += 137)
      for (let height = 360; height < 2600; height += 91) {
        const view = fitViewport(width, height)
        expect(view.width).toBeGreaterThanOrEqual(SAFE.width)
        expect(view.height).toBeGreaterThanOrEqual(SAFE.height)
      }
  })

  it('keeps a usable scale on tiny windows', () => {
    expect(fitViewport(300, 200).scale).toBe(1)
  })
})

describe('clearOfClock', () => {
  const ipad = { width: 1180, screen: { width: 820, height: 1180 } }

  it.each([
    ['an installed iPad that reports a short page', { ...ipad, height: 788, inset: 32, iosApp: true }, { top: 32, height: 788 }],
    ['the same without a reported inset', { ...ipad, height: 788, inset: 0, iosApp: true }, { top: 32, height: 788 }],
    ['an installed iPad that reports the full page', { ...ipad, height: 820, inset: 32, iosApp: true }, { top: 32, height: 788 }],
    ['a Safari tab', { ...ipad, height: 746, inset: 0, iosApp: false }, { top: 0, height: 746 }],
    ['an installed Honor Pad', { width: 1000, height: 560, screen: { width: 1000, height: 600 }, inset: 0, iosApp: false }, { top: 0, height: 560 }],
    ['an iPhone held sideways', { width: 844, height: 390, screen: { width: 390, height: 844 }, inset: 0, iosApp: true }, { top: 0, height: 390 }],
  ])('keeps %s clear', (_, glass, want) => {
    expect(clearOfClock(glass)).toEqual(want)
  })
})
