import Phaser from 'phaser'
import type { Bench, Step } from '../core/bench'
import type { Base, Bottom, Drink, Flavour, Foam, Liquid, Size, Swirl, Tea, Technique, Top } from '../core/drinks'
import type { Mix } from '../core/scoring'
import type { equipment } from '../core/progress'
import { isTea } from '../core/drinks'
import type { Fx } from '../render/fx'
import type { StageScene } from '../scenes/stage'
import tools from '../render/tools.json'
import { shade } from '../render/palette'
import { groundTexture, shelfTexture, trayTexture } from '../ui/skin'
import { CupView } from '../render/cupView'

/** Only what today's recipes need is on the workbench. */
export interface Stock {
  teas: Tea[]
  bases: Base[]
  flavours: Flavour[]
  techniques: Technique[]
  sizes: Size[]
  liquids: Liquid[]
  bottoms: Bottom[]
  swirls: Swirl[]
  foams: Foam[]
  tops: Top[]
  torch: boolean
}

export function stockFor(drinks: readonly Drink[], addons: readonly Bottom[]): Stock {
  const all = <T>(pick: (d: Drink) => readonly T[]) => [...new Set(drinks.flatMap(pick))]
  const order = <T extends string>(list: T[], by: readonly T[]) => by.filter((x) => list.includes(x))
  const bases = all((d) => (d.recipe.pours.some((p) => p.liquid === 'mix') ? [d.recipe.base] : []))
  return {
    bases: order<Base>(bases, ['thai', 'green', 'black', 'tuki', 'milk', 'lemonade']),
    teas: bases.filter(isTea),
    flavours: all((d) => d.recipe.flavours),
    techniques: order<Technique>(all((d) => [d.recipe.technique]), ['none', 'pull', 'shake', 'whisk', 'blend']),
    sizes: order<Size>(all((d) => Object.keys(d.prices) as Size[]), ['R', 'L', 'T']),
    liquids: all((d) => d.recipe.pours.map((p) => p.liquid)),
    bottoms: [...new Set([...all((d) => Object.keys(d.recipe.bottoms) as Bottom[]), ...addons])],
    swirls: all((d) => (d.recipe.swirl ? [d.recipe.swirl] : [])),
    foams: all((d) => (d.recipe.foam ? [d.recipe.foam] : [])),
    tops: all((d) => d.recipe.tops),
    torch: drinks.some((d) => d.recipe.torch),
  }
}

/** What the stations share. */
export interface Kitchen {
  scene: StageScene
  bench: Bench
  fx: Fx
  stock: Stock
  gear: ReturnType<typeof equipment>
  /** Holding is replaced by one tap to start and one to stop. */
  readonly tapToPour: boolean
  /** The recipe card on the slip. Its lines are drawn on the cup. */
  readonly pinned: Drink | null
  /** Call after any step, so slip, guide and stations stay in step. */
  changed(done?: Step['do']): void
  go(station: Step['station']): void
  serve(): void
}

/** How the guide shows a step. Positions are on the station's sheet. */
export type Gesture =
  | { kind: 'tap' | 'hold'; x: number; y: number }
  | { kind: 'drag'; x: number; y: number; to: { x: number; y: number } }
  | { kind: 'rub' | 'pull' | 'shake' | 'whisk'; x: number; y: number; size: number }
  | { kind: 'wait' }

export interface Station extends Phaser.GameObjects.Container {
  refresh(): void
  tick(seconds: number): void
  gesture(step: Step): Gesture
}

type Art = { w: number; h: number; foot: number[]; tip?: number[]; plate?: number[] }
/** Feet and pouring points of the modelled tools, written by tools/art/export.py. */
export const ART = tools as Record<string, Art>

/** Puts the middle of a tool's base on its position. Tools without that data stand on their lowest row. */
export function stand<T extends Phaser.GameObjects.Image>(image: T, name: string): T {
  const art = ART[name]
  return art ? image.setOrigin(art.foot[0]! / art.w, art.foot[1]! / art.h) : image.setOrigin(0.5, 1)
}

/** A tilted pitcher or carton with the drink showing through. Its position is the middle of the picture. */
export function pourer(scene: Phaser.Scene, frame: string, tone: { ramp: Parameters<typeof shade>[0]; tone: number }) {
  const box = scene.add.container(0, 0)
  if (frame.startsWith('pitcher')) box.add(scene.add.image(0, 0, 'props', `${frame}-fill`).setTint(Phaser.Display.Color.GetColor(...shade(tone.ramp, tone.tone))))
  box.add(scene.add.image(0, 0, 'props', frame))
  return box
}

/** Where liquid leaves a container that is tilted to the left, measured from its middle. */
export function spout(kind: 'kettle' | 'pitcher' | 'steel' | 'carton' | 'tin', angle: 0 | 30 | 60 | 90) {
  const art = ART[`${kind}-${angle}`]
  if (art?.tip) return { x: art.tip[0]! - art.w / 2, y: art.tip[1]! - art.h / 2 }
  const tip = { kettle: [-33, -18], pitcher: [-33, -29], steel: [-34, -29], carton: [-16, -27], tin: [-12, -19] }[kind]
  const a = (angle * Math.PI) / 180
  const [x, y] = tip as [number, number]
  return { x: x * Math.cos(a) + y * Math.sin(a), y: -x * Math.sin(a) + y * Math.cos(a) }
}

/** An object on the bench that reacts to fingers. */
export function reach(target: Phaser.GameObjects.Image, on: { tap?: () => void; down?: (pointer: Phaser.Input.Pointer) => void; up?: () => void }, pad = 4) {
  const { width, height } = target
  target.setInteractive(new Phaser.Geom.Rectangle(-pad, -pad, width + pad * 2, height + pad * 2), Phaser.Geom.Rectangle.Contains)
  target.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    on.down?.(pointer)
    on.tap?.()
  })
  if (on.up) target.on('pointerup', on.up)
  return target
}

/** With tap to pour, the next tap anywhere stops. The container has moved over the cup by then, so its old place is no help. */
export function anyTapStops({ scene, tapToPour }: Kitchen, pouring: () => unknown, stop: () => void) {
  if (!tapToPour) return
  const started = pouring()
  scene.input.once('pointerup', () => scene.input.once('pointerdown', () => pouring() === started && stop()))
}

export const BASE_NAMES: Record<Base, string> = { thai: 'Thai tea', green: 'Jasmine green', black: 'Black tea', tuki: 'Tuki tea', milk: 'Milk', lemonade: 'Lemonade' }
export const FLAVOUR_NAMES: Record<Flavour, string> = {
  pink: 'Sala pink', cocoa: 'Cocoa', okinawa: 'Okinawa', banana: 'Banana', matcha: 'Matcha', rabbit: 'White Rabbit', hazelnut: 'Hazelnut', pistachio: 'Pistachio',
  yuzu: 'Yuzu', blueberry: 'Blueberry', lychee: 'Lychee', peach: 'Peach', strawberry: 'Strawberry', mulberry: 'Mulberry', sakura: 'Sakura',
}
export const TOOL_NAMES: Record<Technique, string> = { none: 'Stir', pull: 'Pull', shake: 'Shake', whisk: 'Whisk', blend: 'Blend' }
export const EXTRA_NAMES: Record<Bottom | Swirl | Foam | Top, string> = {
  pearls: 'Pearls', small: 'Mini pearls', jelly: 'Sugar jelly', grass: 'Grass jelly', pudding: 'Pudding', bomb: 'Berry bombs', mochi: 'Mochi',
  cheesecake: 'Cheesecake', oreo: 'Oreo cream', ube: 'Ube cream', ichigo: 'Ichigo cream', brown: 'Brown sugar', shell: 'Choco shell',
  seasalt: 'Sea salt foam', teacream: 'Tea cream', cheesesalt: 'Cheese foam', whipped: 'Whipped cream', pistachiocream: 'Pistachio cream',
  sugar: 'Sugar', biscoff: 'Biscoff', pistachio: 'Pistachio', cookiebits: 'Cookie bits', kataifi: 'Kataifi', lemon: 'Lemon', berries: 'Berries', strawberry: 'Strawberry',
}
export const mixName = (mix: Mix) => [mix.base ? BASE_NAMES[mix.base] : '', ...mix.flavours.map((f) => FLAVOUR_NAMES[f])].filter(Boolean).join(' + ')

/** The middle of the wooden ledge along the back of the counter, and of the wall shelf above it. */
export const LEDGE = 185
export const UPPER = 128

/** The shelf on the wall, for when the ledge is full. */
export function upperShelf({ scene }: Kitchen, parent: Phaser.GameObjects.Container, x: number, width: number) {
  parent.add(scene.add.image(x, UPPER + 6, shelfTexture(scene, width)).setOrigin(0))
}

/** A tray or mat under a group of things, given by its corners on the sheet. */
export function tray({ scene }: Kitchen, parent: Phaser.GameObjects.Container, kind: 'stone' | 'slate', x0: number, y0: number, x1: number, y1: number) {
  const image = scene.add.image(x0, y0, trayTexture(scene, x1 - x0, y1 - y0, kind)).setOrigin(0)
  parent.add(image)
  return image
}

type Standing = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible

/** Shadows under everything that stands on the bench. A shadow goes away while its owner is in the hand. */
export class Grounds {
  private all: { shadow: Phaser.GameObjects.Image; owner: Standing; x: number; y: number }[] = []

  constructor(
    private scene: Phaser.Scene,
    private parent: Phaser.GameObjects.Container,
  ) {}

  /** `width` is the width of the base and `dx` its distance from the owner's middle. Modelled tools stand on the middle of their base. */
  under(owner: Standing, width: number, dx = 0, base: { depth?: number; dy?: number; box?: boolean } = {}) {
    const { depth = Math.round(width * 0.5), dy = 0, box = false } = base
    const shadow = this.scene.add.image(Math.round(owner.x + dx - width / 2) - 1, Math.round(owner.y + dy - depth / 2) - 1, groundTexture(this.scene, width, depth, box)).setOrigin(0)
    this.parent.addAt(shadow, this.parent.getIndex(owner))
    this.all.push({ shadow, owner, x: owner.x, y: owner.y })
  }

  tick() {
    for (const { shadow, owner, x, y } of this.all) shadow.setVisible(owner.visible && Math.abs(owner.x - x) < 5 && Math.abs(owner.y - y) < 5)
  }
}

/** Spare things along the back ledge, so the bench looks lived in before the shop has much to put there. */
export function wallShelf({ scene }: Kitchen, parent: Phaser.GameObjects.Container, things: readonly string[], x: number) {
  const y = LEDGE
  things.forEach((thing, i) => {
    const at = x + 36 + i * 54
    if (thing !== 'cup') return parent.add(stand(scene.add.image(at, y + (ART[thing] ? 0 : 5), 'props', thing), thing))
    // Cups are stacked inside each other.
    for (let k = 0; k < 3; k++) {
      parent.add(new CupView(scene, at, y - k * 6, 'smallR', { layers: [] }))
    }
    return parent
  })
}
