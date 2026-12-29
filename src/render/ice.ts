import type Phaser from 'phaser'
import { PALETTE, type RGB } from './palette'
import { noise, Pixels } from './pixels'
import { upload } from './texture'

/** How much the camera looks down: a step towards us moves this far down the screen, a step up moves one whole pixel. */
export const LEAN = 0.46

/** One view of a cube. Every value belongs to a pixel; `lit` is 9 where there is no ice. */
export interface CubeView {
  size: number
  /** From dark (-1) to bright (2). */
  lit: Float32Array
  /** Height and depth of the point on the cube that the pixel shows, from the middle of the cube. */
  up: Float32Array
  near: Float32Array
}

const TURNS = 10
const TILTS = 8
const SUN = [-0.5, 0.74, 0.45] as const
const views = new Map<string, CubeView>()

const mix = (a: RGB, b: RGB): RGB => [0, 1, 2].map((i) => Math.round((a[i]! + b[i]!) / 2)) as unknown as RGB
const { blue, white } = PALETTE
/** Dry ice, from its shaded side to a sharp edge. */
export const ICE: RGB[] = [mix(blue[3]!, blue[4]!), blue[4]!, mix(blue[4]!, white[3]!), mix(mix(blue[4]!, white[3]!), white[3]!), white[3]!]

const wrap = (angle: number, steps: number) => ((Math.round((angle / (Math.PI / 2)) * steps) % steps) + steps) % steps

/**
 * A cube of ice as the camera sees it, turned by `yaw` and tipped by `pitch` and `roll`. A quarter turn looks the
 * same, so a small number of views covers every position. Each is worked out once.
 */
export function cubeView(side: number, yaw: number, pitch: number, roll: number): CubeView {
  const [a, b, c] = [wrap(yaw, TURNS), wrap(pitch, TILTS), wrap(roll, TILTS)]
  const key = `${side}/${a}/${b}/${c}`
  const known = views.get(key)
  if (known) return known
  const angle = (k: number, n: number) => (k / n) * (Math.PI / 2)
  const [cy, sy] = [Math.cos(angle(a, TURNS)), Math.sin(angle(a, TURNS))]
  const [cp, sp] = [Math.cos(angle(b, TILTS)), Math.sin(angle(b, TILTS))]
  const [cr, sr] = [Math.cos(angle(c, TILTS)), Math.sin(angle(c, TILTS))]
  // From the world into the cube: undo the turn, then the tips.
  const inside = (x: number, y: number, z: number) => {
    const [x1, z1] = [x * cy - z * sy, x * sy + z * cy]
    const [y2, z2] = [y * cp + z1 * sp, z1 * cp - y * sp]
    return [x1 * cr + y2 * sr, y2 * cr - x1 * sr, z2] as const
  }
  const half = side / 2
  const radius = Math.ceil(side * 0.9)
  const size = radius * 2 + 1
  const view: CubeView = { size, lit: new Float32Array(size * size).fill(9), up: new Float32Array(size * size), near: new Float32Array(size * size) }
  const steep = Math.hypot(1, LEAN)
  const gaze = [0, -LEAN / steep, -1 / steep] as const
  const ray = inside(...gaze)
  const sun = inside(...SUN)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      // A point on the screen, seen as a line through the world.
      const rise = (radius - j) / (steep * steep)
      const from = inside(i - radius, rise, -rise * LEAN)
      let near = -1e9
      let far = 1e9
      let face = 0
      for (let k = 0; k < 3; k++) {
        const d = ray[k]!
        if (Math.abs(d) < 1e-6) {
          if (Math.abs(from[k]!) > half) near = 1e9
          continue
        }
        const [p, q] = [(-half - from[k]!) / d, (half - from[k]!) / d]
        if (Math.min(p, q) > near) [near, face] = [Math.min(p, q), k]
        far = Math.min(far, Math.max(p, q))
      }
      if (near >= far) continue
      const hit = [0, 1, 2].map((k) => from[k]! + ray[k]! * near)
      // Melting has taken the corners.
      if (Math.hypot(...hit) > side * 0.79) continue
      const at = j * size + i
      const facing = -Math.sign(ray[face]!) * sun[face]!
      const [u, v] = hit.filter((_, k) => k !== face) as [number, number]
      const edge = half - Math.max(Math.abs(u), Math.abs(v))
      const heart = Math.hypot(u, v) < side * 0.27 && noise(u * 0.3 + a, v * 0.3 + face * 9, 3) > 0.42
      view.lit[at] = edge < Math.max(0.9, side * 0.065) && side > 7 ? 2 : -0.7 + Math.max(0, facing) * 2.3 + (heart ? 0.55 : 0)
      view.up[at] = rise + gaze[1] * near
      view.near[at] = -rise * LEAN + gaze[2] * near
    }
  views.set(key, view)
  return view
}

const SPIN = 12

/** A cube on its way through the air. `step` turns it a little further. */
export function cubeTexture(scene: Phaser.Scene, step: number, side = 21): string {
  const k = ((Math.round(step) % SPIN) + SPIN) % SPIN
  const key = `cube-${side}-${k}`
  if (scene.textures.exists(key)) return key
  const turn = (k / SPIN) * Math.PI
  const view = cubeView(side, turn * 0.5, turn, turn * 0.5)
  const picture = new Pixels(view.size, view.size)
  view.lit.forEach((lit, i) => lit < 5 && picture.set(i % view.size, Math.floor(i / view.size), ICE[Math.max(0, Math.min(4, Math.round(lit + 1.4)))]!))
  return upload(scene, key, picture)
}
