import Phaser from 'phaser'
import { clockText } from '../core/clock'
import { shade, tint, type RGB } from '../render/palette'
import { cached, slab } from './skin'

/** The middle of the round window, and how far its glass reaches. */
const MID = 27
const GLASS = 21
/** The picture behind the glass changes every twenty minutes. */
const SKIP = 20

interface Sky {
  until: number
  top: RGB
  low: RGB
  hill: RGB
  grass: RGB
}
const SKIES: Sky[] = [
  { until: 11 * 60, top: shade('blue', 3), low: shade('mango', 4), hill: shade('teal', 4), grass: shade('moss', 3) },
  { until: 16 * 60, top: shade('blue', 3), low: shade('blue', 4), hill: shade('teal', 4), grass: shade('moss', 3) },
  { until: 17.5 * 60, top: shade('mango', 3), low: shade('mango', 4), hill: shade('teal', 3), grass: shade('moss', 2) },
  { until: 18 * 60, top: shade('ube', 1), low: shade('cha', 3), hill: shade('teal', 2), grass: shade('moss', 1) },
  { until: Infinity, top: shade('blue', 0), low: shade('blue', 1), hill: shade('teal', 1), grass: shade('moss', 0) },
]
const RAIN: Sky = { until: 0, top: shade('stone', 1), low: shade('stone', 2), hill: shade('teal', 2), grass: shade('moss', 1) }

/** The street through a round window: the sun climbs and sinks, then the moon comes up and the shop lights its windows. */
function windowTexture(scene: Phaser.Scene, minutes: number, rain: boolean): string {
  const at = Math.floor(minutes / SKIP) * SKIP
  return cached(scene, `clock-${at}-${rain}`, MID * 2 + 1, MID * 2 + 4, (p) => {
    const night = at >= 18 * 60
    const sky = SKIES.find((s) => at < s.until)!
    const { top, low, hill, grass } = rain && !night ? RAIN : sky
    const disc = (cx: number, cy: number, r: number, paint: (x: number, y: number) => RGB | null) => {
      for (let y = Math.ceil(cy - r); y <= cy + r; y++) for (let x = Math.ceil(cx - r); x <= cx + r; x++) {
        const color = Math.hypot(x - cx, y - cy) <= r + 0.3 ? paint(x, y) : null
        if (color) p.set(x, y, color)
      }
    }
    const inside = (x: number, y: number) => Math.hypot(x - MID, y - MID) <= GLASS + 0.3
    // The rim, in the same orange metal as the lit sign.
    disc(MID, MID + 2, 26, () => shade('ink', 0))
    disc(MID, MID, 26, () => shade('mango', 0))
    disc(MID, MID, 25, (x, y) => shade('mango', x + y < MID * 2 - 14 ? 4 : x + y > MID * 2 + 18 ? 2 : 3))
    for (let i = 0; i < 12; i++) {
      const [x, y] = [Math.round(MID + Math.sin((i * Math.PI) / 6) * 23.4), Math.round(MID - Math.cos((i * Math.PI) / 6) * 23.4)]
      p.set(x, y, shade('mango', 0))
      if (i % 3 === 0) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]] as const) p.set(x + dx, y + dy, shade('mango', 0))
    }
    disc(MID, MID, GLASS + 1, () => shade('mango', 0))
    // Sky in two bands, joined by a row of teeth.
    disc(MID, MID, GLASS, (x, y) => (y < MID - 2 + (x % 4 < 2 ? 0 : 2) ? top : low))
    if (night) for (const [x, y] of [[15, 17], [22, 11], [36, 13], [41, 21], [30, 20], [12, 25]] as const) p.set(x, y, shade('wall', 5))
    // The sun crosses until six, the moon from six on.
    const t = night ? 0.25 + (at - 18 * 60) / 460 : (at - 8 * 60) / (10 * 60)
    const [sx, sy] = [Math.round(MID - 17 + 34 * t), Math.round(MID + 6 - Math.sin(Math.PI * Math.min(1, t)) * 19)]
    if (!rain) {
      const body = night ? shade('lemon', 3) : at >= 16 * 60 ? shade('cha', 2) : shade('lemon', 2)
      if (!night) disc(sx, sy, 6, (x, y) => (inside(x, y) && (x + y) % 2 === 0 ? shade('lemon', 3) : null))
      disc(sx, sy, 4, (x, y) => (inside(x, y) && !(night && Math.hypot(x - sx - 2, y - sy + 1) < 3) ? body : null))
    }
    disc(MID, MID, GLASS, (x, y) => (y > MID + 5 + Math.round(Math.sin(x / 5) * 2) ? hill : null))
    disc(MID, MID, GLASS, (_, y) => (y > MID + 12 ? grass : null))
    // A little tea shop with its awning.
    slab(p, 20, 31, 35, 40, 0, shade('wall', night ? 1 : 4))
    for (let x = 18; x <= 37; x++) for (let y = 28; y <= 31; y++) if (y < 31 || x % 4 < 2) p.set(x, y, shade(Math.floor(x / 2) % 2 ? 'mango' : 'wall', Math.floor(x / 2) % 2 ? (night ? 1 : 2) : night ? 2 : 5))
    slab(p, 22, 34, 27, 37, 0, night || rain ? shade('mango', 4) : shade('blue', 3))
    slab(p, 30, 34, 33, 40, 0, shade('wood', night ? 1 : 3))
    if (rain) for (let i = 0; i < 14; i++) for (let k = 0; k < 3; k++) {
      const [x, y] = [10 + ((i * 13) % 35) - (k >> 1), 9 + ((i * 17) % 34) + k]
      if (inside(x, y)) p.set(x, y, shade('blue', 4))
    }
    // Light on the glass.
    for (let i = 0; i < 9; i++) p.set(13 + i, 20 - i, shade('white', 3))
    for (let i = 0; i < 4; i++) p.set(13 + i, 23 - i, shade('white', 3))
  })
}

/** The plate behind the window, with a line for the day and a line for the time. */
const plateTexture = (scene: Phaser.Scene, width: number) =>
  cached(scene, `clock-plate-${width}`, width, 43, (p) => {
    const w = width - 1
    slab(p, 0, 2, w, 42, 7, shade('ink', 0))
    slab(p, 0, 0, w, 40, 7, shade('mango', 0))
    slab(p, 1, 1, w - 1, 39, 6, shade('mango', 3))
    slab(p, 3, 3, w - 3, 37, 5, shade('teal', 0))
    slab(p, 4, 5, w - 4, 37, 4, shade('teal', 1))
    p.row(33, w - 9, 20, shade('teal', 2))
  })

/** The shop's clock: a round window with the hour of the day in it, and next to it the day and the time. */
export class Clock extends Phaser.GameObjects.Container {
  /** Grows with the day, so that even the ten thousandth has room. */
  readonly wide: number
  private glass: Phaser.GameObjects.Image
  private time: Phaser.GameObjects.BitmapText
  private shown = -1

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    day: number,
    private rain: boolean,
  ) {
    super(scene, x, y)
    const words = scene.add.bitmapText(60, 9, 'big', `Day ${day}`).setTint(tint('wall', 5))
    this.wide = Math.max(138, 60 + Math.ceil(words.width) + 14)
    const plate = scene.add.image(MID - 4, 7, plateTexture(scene, this.wide - MID + 4)).setOrigin(0)
    this.glass = scene.add.image(0, 0, windowTexture(scene, 10 * 60, rain)).setOrigin(0)
    this.time = scene.add.bitmapText(60, 27, 'big', '').setTint(tint('mango', 4))
    this.add([plate, words, this.time, this.glass])
    scene.add.existing(this)
  }

  /** Shows a time, in skips of ten minutes. */
  show(minutes: number) {
    const at = Math.floor(minutes / 10)
    if (at === this.shown) return
    this.shown = at
    this.time.setText(clockText(minutes))
    this.glass.setTexture(windowTexture(this.scene, minutes, this.rain))
  }
}
