/** The area every screen must show, and the area the scenery is painted for, in art pixels. */
export const SAFE = { width: 576, height: 360 }
export const ART = { width: 704, height: 448 }

export interface Viewport {
  /** Device pixels per art pixel. Always a whole number, so every art pixel is the same size. */
  scale: number
  width: number
  height: number
}

/** Picks the largest whole-number scale that still shows the safe area. Sizes are in device pixels. */
export function fitViewport(deviceWidth: number, deviceHeight: number): Viewport {
  const scale = Math.max(1, Math.floor(Math.min(deviceWidth / SAFE.width, deviceHeight / SAFE.height)))
  return {
    scale,
    width: Math.min(ART.width, Math.ceil(deviceWidth / scale)),
    height: Math.min(ART.height, Math.ceil(deviceHeight / scale)),
  }
}
