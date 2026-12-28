import ramps from './palette.json'

export type Ramp = keyof typeof ramps
export type RGB = readonly [number, number, number]

const parse = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as RGB

/** Every colour in the game, grouped into ramps that run from dark to light. */
export const PALETTE = Object.fromEntries(Object.entries(ramps).map(([name, ramp]) => [name, ramp.map(parse)])) as Record<Ramp, RGB[]>

/** A colour from a ramp. Steps outside the ramp stop at its ends. */
export function shade(ramp: Ramp, step: number): RGB {
  const colors = PALETTE[ramp]
  return colors[Math.max(0, Math.min(colors.length - 1, Math.round(step)))]!
}

/** A colour as the number Phaser expects. */
export function tint(ramp: Ramp, step: number): number {
  const [r, g, b] = shade(ramp, step)
  return (r << 16) | (g << 8) | b
}
