import type { RGB } from './palette'

/** A small picture edited one whole pixel at a time. There is no blending, so nothing can blur. */
export class Pixels {
  readonly data: Uint8ClampedArray<ArrayBuffer>

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4)
  }

  clear() {
    this.data.fill(0)
  }

  set(x: number, y: number, color: RGB, alpha = 255) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const i = (y * this.width + x) * 4
    this.data[i] = color[0]
    this.data[i + 1] = color[1]
    this.data[i + 2] = color[2]
    this.data[i + 3] = alpha
  }

  filled(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.data[(y * this.width + x) * 4 + 3]! > 0
  }

  row(x0: number, x1: number, y: number, color: RGB) {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.set(x, y, color)
  }

  /** Draws rows of characters; each character is looked up in `key`, and anything missing is left clear. */
  stamp(x: number, y: number, rows: readonly string[], key: Record<string, RGB>) {
    rows.forEach((row, j) =>
      [...row].forEach((char, i) => {
        const color = key[char]
        if (color) this.set(x + i, y + j, color)
      }),
    )
  }
}

/** A repeatable random number from 0 to 1 for a grid position. */
export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth repeatable noise from 0 to 1. */
export function noise(x: number, y: number, seed = 0): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const ease = (t: number) => t * t * (3 - 2 * t)
  const u = ease(x - x0)
  const v = ease(y - y0)
  const top = hash(x0, y0, seed) * (1 - u) + hash(x0 + 1, y0, seed) * u
  const bottom = hash(x0, y0 + 1, seed) * (1 - u) + hash(x0 + 1, y0 + 1, seed) * u
  return top * (1 - v) + bottom * v
}
