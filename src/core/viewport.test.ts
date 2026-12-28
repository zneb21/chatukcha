import { describe, expect, it } from 'vitest'
import { ART, fitViewport, SAFE } from './viewport'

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
