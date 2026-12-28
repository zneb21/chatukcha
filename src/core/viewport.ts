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

export interface Glass {
  /** What the browser reports for the page. */
  width: number
  height: number
  /** What the device reports for the whole screen. */
  screen: { width: number; height: number }
  /** Height of a clock or camera cut-out that lies over the page. */
  inset: number
  /** Opened from its icon on an iPhone or iPad. */
  iosApp: boolean
}

/**
 * The part of the screen the game may use, in CSS pixels. An installed iPad app lies under the clock,
 * and there iPadOS reports a page that is too short by exactly the clock's height, which leaves a bare strip at the bottom.
 */
export function clearOfClock({ width, height, screen, inset, iosApp }: Glass): { top: number; height: number } {
  const long = Math.max(screen.width, screen.height)
  const short = Math.min(screen.width, screen.height)
  const missing = iosApp && width === long && height < short && short - height <= 60 ? short - height : 0
  const top = Math.max(inset, missing)
  return { top, height: height + missing - top }
}
