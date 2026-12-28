/** The area every screen must show, and the area the scenery is painted for, in art pixels. */
export const SAFE = { width: 590, height: 360 }
export const ART = { width: 704, height: 448 }

export interface Viewport {
  /** Device pixels per art pixel. A whole number, so every art pixel is the same size, unless that would make the game tiny. */
  scale: number
  width: number
  height: number
}

/** Rounding down may cost this much size before whole pixels are given up. Uneven pixels show more on a coarse screen, so it waits longer. */
const wasteFor = (density: number) => (density >= 1.5 ? 1.25 : 1.5)

/** Picks the largest scale that still shows the safe area. Sizes are in device pixels. */
export function fitViewport(deviceWidth: number, deviceHeight: number, density = 1): Viewport {
  const exact = Math.min(deviceWidth / SAFE.width, deviceHeight / SAFE.height)
  const whole = Math.max(1, Math.floor(exact))
  const scale = exact / whole > wasteFor(density) ? exact : whole
  return {
    scale,
    width: Math.min(ART.width, Math.ceil(deviceWidth / scale - 1e-6)),
    height: Math.min(ART.height, Math.ceil(deviceHeight / scale - 1e-6)),
  }
}
