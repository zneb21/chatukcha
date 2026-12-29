/** What happens inside a drink, seen from the side: a small box of liquid that swirls, and milk that travels in it. */
export class Fluid {
  /** Speeds live on a coarse grid, the milk on one twice as fine. */
  readonly w: number
  readonly h: number
  readonly milk: Float32Array
  private readonly cw: number
  private readonly ch: number
  private u: Float32Array
  private v: Float32Array
  private u0: Float32Array
  private v0: Float32Array
  private push: Float32Array
  private milk0: Float32Array
  /** Rows that hold liquid, on the fine grid. */
  rows = 0
  /** How hard milk sinks. Below zero it rises. */
  weight = 0
  /** How fast milk and tea blend into one colour. */
  blend = 0

  constructor(width: number, height: number) {
    this.cw = Math.ceil(width / 2)
    this.ch = Math.ceil(height / 2)
    this.w = this.cw * 2
    this.h = this.ch * 2
    const coarse = () => new Float32Array(this.cw * this.ch)
    ;[this.u, this.v, this.u0, this.v0, this.push] = [coarse(), coarse(), coarse(), coarse(), coarse()]
    this.milk = new Float32Array(this.w * this.h)
    this.milk0 = new Float32Array(this.w * this.h)
  }

  /** Raises or lowers the surface. New rows look like the one below, so nothing pops into view. */
  fill(rows: number) {
    rows = Math.max(0, Math.min(this.h, Math.round(rows)))
    const { milk, w } = this
    for (let y = this.rows; y < rows; y++) for (let x = 0; x < w; x++) milk[y * w + x] = y ? milk[(y - 1) * w + x]! : 0
    for (let y = rows; y < this.rows; y++) milk.fill(0, y * w, (y + 1) * w)
    this.rows = rows
  }

  /** How much milk there is, in rows. */
  amount() {
    let sum = 0
    for (let i = 0; i < this.rows * this.w; i++) sum += this.milk[i]!
    return sum / this.w
  }

  /** Stirring: every part moves this much closer to one even colour, the top the least. */
  even(share: number) {
    const { milk, rows, w } = this
    const mean = this.amount() / Math.max(1, rows)
    for (let y = 0; y < rows; y++) {
      const wanted = mean * (0.72 + 0.62 * (y / rows) ** 2)
      for (let x = 0; x < w; x++) milk[y * w + x]! += (wanted - milk[y * w + x]!) * share
    }
  }

  thin(by: number) {
    for (let i = 0; i < this.rows * this.w; i++) this.milk[i]! *= by
  }

  /** Puts milk in around a point and returns what did not fit. */
  add(x: number, y: number, size: number, rows: number) {
    const { milk, w } = this
    const spots: [number, number][] = []
    let all = 0
    for (let j = Math.max(0, Math.floor(y - size * 2)); j < Math.min(this.rows, y + size * 2); j++)
      for (let i = Math.max(0, Math.floor(x - size * 2)); i < Math.min(w, x + size * 2); i++) {
        const share = Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (size * size)) * (1 - milk[j * w + i]!)
        spots.push([j * w + i, share])
        all += share
      }
    let left = rows * w
    if (all > 0) {
      const each = left / all
      for (const [i, share] of spots) {
        const more = Math.min(1 - milk[i]!, share * each)
        milk[i]! += more
        left -= more
      }
    }
    return Math.max(0, left / w)
  }

  /** Pulls the liquid around a point along, up to the given speed. */
  stir(x: number, y: number, size: number, vx: number, vy: number, grip = 0.5) {
    const { cw, u, v } = this
    const top = Math.floor(this.rows / 2)
    x /= 2
    y /= 2
    size /= 2
    for (let j = Math.max(0, Math.floor(y - size * 2)); j < Math.min(top, y + size * 2); j++)
      for (let i = Math.max(0, Math.floor(x - size * 2)); i < Math.min(cw, x + size * 2); i++) {
        const share = grip * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (size * size))
        const at = j * cw + i
        u[at]! += (vx - u[at]!) * share
        v[at]! += (vy - v[at]!) * share
      }
  }

  /** Speed at a place on the fine grid, in fine cells a second. */
  flow(x: number, y: number) {
    const i = Math.max(0, Math.min(this.cw - 1, Math.floor(x / 2)))
    const j = Math.max(0, Math.min(this.ch - 1, Math.floor(y / 2)))
    return { x: this.u[j * this.cw + i]!, y: this.v[j * this.cw + i]! }
  }

  step(dt: number) {
    const { cw, w } = this
    const top = Math.floor(this.rows / 2)
    if (top < 3) return
    // Curls would die out on so coarse a grid, so they get a little back.
    const { u, v } = this
    const curl = this.push
    for (let j = 1; j < top - 1; j++) for (let i = 1; i < cw - 1; i++) curl[j * cw + i] = (v[j * cw + i + 1]! - v[j * cw + i - 1]! - u[(j + 1) * cw + i]! + u[(j - 1) * cw + i]!) / 2
    for (let j = 2; j < top - 2; j++)
      for (let i = 2; i < cw - 2; i++) {
        const at = j * cw + i
        const gx = Math.abs(curl[at + 1]!) - Math.abs(curl[at - 1]!)
        const gy = Math.abs(curl[at + cw]!) - Math.abs(curl[at - cw]!)
        const length = Math.hypot(gx, gy) + 0.01
        u[at]! += (gy / length) * curl[at]! * dt * 5
        v[at]! -= (gx / length) * curl[at]! * dt * 5
      }
    if (this.weight)
      for (let j = 1; j < top; j++)
        for (let i = 0; i < cw; i++) {
          const f = (j * 2 * w + i * 2) | 0
          v[j * cw + i]! -= (this.milk[f]! + this.milk[f + 1]! + this.milk[f + w]! + this.milk[f + w + 1]!) * 0.25 * this.weight * dt
        }
    this.solve(top)
    this.carry(dt, top)
    this.solve(top)
    this.spread(dt)
  }

  /** Liquid cannot be squeezed: whatever flows into a place flows out again. */
  private solve(top: number) {
    const { cw, u, v, push } = this
    for (let j = 0; j < top; j++) u[j * cw] = u[j * cw + cw - 1] = 0
    for (let i = 0; i < cw; i++) v[i] = v[(top - 1) * cw + i] = 0
    const gap = this.u0
    for (let j = 0; j < top; j++)
      for (let i = 0; i < cw; i++) {
        const at = j * cw + i
        gap[at] = ((i < cw - 1 ? u[at + 1]! : 0) - (i ? u[at - 1]! : 0) + (j < top - 1 ? v[at + cw]! : 0) - (j ? v[at - cw]! : 0)) / 2
      }
    push.fill(0)
    for (let round = 0; round < 14; round++)
      for (let j = 0; j < top; j++)
        for (let i = 0; i < cw; i++) {
          const at = j * cw + i
          const around = push[i ? at - 1 : at]! + push[i < cw - 1 ? at + 1 : at]! + push[j ? at - cw : at]! + push[j < top - 1 ? at + cw : at]!
          push[at]! += ((around - gap[at]!) / 4 - push[at]!) * 1.6
        }
    for (let j = 0; j < top; j++)
      for (let i = 0; i < cw; i++) {
        const at = j * cw + i
        u[at]! -= (push[i < cw - 1 ? at + 1 : at]! - push[i ? at - 1 : at]!) / 2
        v[at]! -= (push[j < top - 1 ? at + cw : at]! - push[j ? at - cw : at]!) / 2
      }
  }

  private carry(dt: number, top: number) {
    const { cw } = this
    ;[this.u, this.u0] = [this.u0, this.u]
    ;[this.v, this.v0] = [this.v0, this.v]
    const calm = Math.exp(-dt * 0.9)
    for (let j = 0; j < top; j++)
      for (let i = 0; i < cw; i++) {
        const at = j * cw + i
        const x = i - (this.u0[at]! * dt) / 2
        const y = j - (this.v0[at]! * dt) / 2
        this.u[at] = between(this.u0, cw, top, x, y) * calm
        this.v[at] = between(this.v0, cw, top, x, y) * calm
      }
  }

  private spread(dt: number) {
    const { w, cw, rows, milk, milk0, u, v } = this
    const top = Math.floor(rows / 2)
    let before = 0
    for (let i = 0; i < rows * w; i++) before += milk[i]!
    if (before < 0.01) return
    const even = Math.min(0.2, this.blend * dt)
    if (even) {
      milk0.set(milk)
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < w; x++) {
          const at = y * w + x
          milk[at]! += even * (milk0[x ? at - 1 : at]! + milk0[x < w - 1 ? at + 1 : at]! + milk0[y ? at - w : at]! + milk0[y < rows - 1 ? at + w : at]! - 4 * milk0[at]!)
        }
    }
    milk0.set(milk)
    let after = 0
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < w; x++) {
        const [cx, cy] = [x / 2 - 0.25, y / 2 - 0.25]
        const value = between(milk0, w, rows, x - between(u, cw, top, cx, cy) * dt, y - between(v, cw, top, cx, cy) * dt)
        milk[y * w + x] = value
        after += value
      }
    // Moving things between cells loses or wins a little. Put it back, so that the amount stays what was poured.
    const fix = after > 0 ? before / after : 1
    for (let i = 0; i < rows * w; i++) milk[i] = Math.min(1, milk[i]! * fix)
  }
}

function between(field: Float32Array, w: number, h: number, x: number, y: number) {
  x = Math.max(0, Math.min(w - 1.001, x))
  y = Math.max(0, Math.min(h - 1.001, y))
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [x - i, y - j]
  const at = j * w + i
  return (field[at]! * (1 - a) + field[at + 1]! * a) * (1 - b) + (field[at + w]! * (1 - a) + field[at + w + 1]! * a) * b
}
