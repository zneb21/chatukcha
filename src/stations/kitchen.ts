import Phaser from 'phaser'
import { isPhone } from '../platform/device'
import { fingerAt } from '../scenes/stage'
import type { Bench, Step } from '../core/bench'
import type { Base, Bottom, Drink, Flavour, Foam, Liquid, Size, Swirl, Tea, Technique, Top } from '../core/drinks'
import type { Mix } from '../core/scoring'
import type { equipment } from '../core/progress'
import { isTea } from '../core/drinks'
import type { Fx } from '../render/fx'
import type { StageScene } from '../scenes/stage'
import tools from '../render/tools.json'
import { play } from '../audio/audio'
import { shade, tint } from '../render/palette'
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
  | { kind: 'tap'; x: number; y: number }
  /** `to` is where it can also be carried. */
  | { kind: 'hold'; x: number; y: number; to?: { x: number; y: number } }
  | { kind: 'drag'; x: number; y: number; to: { x: number; y: number } }
  | { kind: 'rub' | 'pull' | 'shake' | 'whisk'; x: number; y: number; size: number }
  | { kind: 'wait' }

export interface Station extends Phaser.GameObjects.Container {
  refresh(): void
  tick(seconds: number): void
  gesture(step: Step): Gesture
}

type Art = { w: number; h: number; foot: number[]; tip?: number[]; plate?: number[]; rim?: number[] }
/** Feet and pouring points of the modelled tools, written by tools/art/export.py. */
export const ART = tools as Record<string, Art>
type Tools = typeof tools
/** Pictures that liquid can leave. A name without a pouring point does not compile. */
type Tilted = { [K in keyof Tools]: Tools[K] extends { tip: number[] } ? K : never }[keyof Tools]

/** Puts the middle of a tool's base on its position. Tools without that data stand on their lowest row. */
export function stand<T extends Phaser.GameObjects.Image>(image: T, name: string): T {
  const art = ART[name]
  return art ? image.setOrigin(art.foot[0]! / art.w, art.foot[1]! / art.h) : image.setOrigin(0.5, 1)
}

/** A tilted pitcher or carton with the drink showing through. Its position is the middle of the picture. */
export function pourer(scene: Phaser.Scene, frame: Tilted, tone: { ramp: Parameters<typeof shade>[0]; tone: number }) {
  const box = scene.add.container(0, 0)
  if (frame.startsWith('pitcher')) box.add(scene.add.image(0, 0, 'props', `${frame}-fill`).setTint(Phaser.Display.Color.GetColor(...shade(tone.ramp, tone.tone))))
  box.add(scene.add.image(0, 0, 'props', frame))
  return box
}

/** Where liquid leaves a container that is tilted to the left, measured from its middle. */
export function spout(frame: Tilted) {
  const { w, h, tip } = tools[frame]
  return { x: tip[0]! - w / 2, y: tip[1]! - h / 2 }
}

/** An upright container rises in an arc and tips until its lip meets the stream. */
export function swingPourer(body: Phaser.GameObjects.Container, origin: Spot, tip: Spot, from: Spot, lift: number) {
  body.setPosition(
    Phaser.Math.Linear(origin.x, from.x - tip.x, lift),
    Phaser.Math.Linear(origin.y, from.y - tip.y, lift) - 24 * Math.sin(lift * Math.PI),
  ).setAngle(60 * (1 - lift))
}

/** The spout follows the hand, then the falling liquid catches up. */
export function steerPour(from: Spot, target: Spot, landing: number, seconds: number) {
  const follow = 1 - Math.exp(-24 * seconds)
  from.x += (target.x - from.x) * follow
  from.y += (target.y - from.y) * follow
  return landing + (from.x - landing) * (1 - Math.exp(-14 * seconds))
}


/** Keep names and touch targets wide, balancing items across two shelves. */
export function shelfSlot(index: number, total: number, centre = 396) {
  const first = total > 4 ? Math.ceil(total / 2) : 0
  const upper = index < first
  const count = upper ? first : total - first
  const column = upper ? index : index - first
  const spacing = Math.min(total > 4 ? 104 : 80, Math.floor(320 / count))
  const middle = total > 4 ? 396 : Math.max(centre, 236 + count * spacing / 2)
  return {
    x: Math.round(middle + (column - (count - 1) / 2) * spacing),
    y: upper ? UPPER + 1 : LEDGE,
    width: spacing - 5,
  }
}

/** Enamel shelf labels stay put while the player carries an ingredient. */
export function shelfLabel(parent: Phaser.GameObjects.Container, item: Phaser.GameObjects.Image, name: string, width: number) {
  const scene = parent.scene
  const x = Math.round(item.x)
  const y = Math.round(item.y) + 3
  const words = scene.add.bitmapText(x, y + 2, 'small', name).setOrigin(0.5, 0).setTint(tint('ink', 1))
  const half = Math.floor(Math.min(width, words.width + 12) / 2)
  const scale = Math.min(1, (half * 2 - 6) / words.width)
  words.setScale(scale, Math.max(0.8, scale))
  if (scale < 0.85) words.y++
  const plate = scene.add.graphics()
  const band = (inset: number, top: number, height: number, colour: number) => {
    const w = half - inset
    plate.fillStyle(colour).fillRect(x - w + 1, top, w * 2 - 2, height).fillRect(x - w, top + 1, w * 2, height - 2)
  }
  band(0, y - 1, 16, tint('ink', 2))
  band(1, y, 13, tint('wall', 5))
  plate.fillStyle(tint('wall', 3)).fillRect(x - half + 2, y + 12, half * 2 - 4, 1)
  parent.add([plate, words])
}

/** A busy shelf shares one caption. Touching or hovering identifies the item. */
export function previewName(item: Phaser.GameObjects.Image, show: () => void) {
  item.setData('inspect', true)
  item.on('pointerdown', show)
  item.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.isDown && !p.wasTouch) show() })
}

/** Brass studs on upgraded equipment indicate its current tier. */
export function studs(parent: Phaser.GameObjects.Container, x: number, y: number, tier: number) {
  if (!tier) return
  const plate = parent.scene.add.graphics()
  parent.add(plate)
  plate.fillStyle(tint('teal', 0)).fillRoundedRect(x - tier * 4 - 2, y, tier * 8 + 4, 9, 3)
  for (let i = 0; i < tier; i++) {
    const at = x - tier * 4 + i * 8 + 2
    plate.fillStyle(tint('mango', 2)).fillRect(at, y + 2, 5, 5).fillStyle(tint('wall', 5)).fillRect(at + 1, y + 2, 2, 2)
  }
}

/** An object on the bench that reacts to fingers. */
export function reach(target: Phaser.GameObjects.Image, on: { tap?: () => void; down?: (pointer: Phaser.Input.Pointer) => void; up?: () => void }, pad = 4) {
  const { width, height } = target
  const phone = isPhone()
  const dx = phone ? Math.max(pad, (32 - width) / 2) : pad
  const dy = phone ? Math.max(pad, (38 - height) / 2) : pad
  target.setInteractive(new Phaser.Geom.Rectangle(-dx, -dy, width + dx * 2, height + dy * 2), Phaser.Geom.Rectangle.Contains)
  target.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    on.down?.(pointer)
    on.tap?.()
  })
  if (on.up) target.on('pointerup', on.up)
  return target
}

type Thing = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible
type Spot = { x: number; y: number }

/** Where the spout of a tilted thing will be, measured from the foot of the same thing standing up. */
export function tipFrom(upright: string, tilted: Tilted): Spot {
  const { w, h, foot } = ART[upright]!
  const { x, y } = spout(tilted)
  return { x: Math.round(w / 2 - foot[0]! + x), y: Math.round(h / 2 - foot[1]! + y) }
}

/** What things go into: the cup or the jug. Its rim shines while something that fits is close enough. */
export class Goal {
  private ring: Phaser.GameObjects.Graphics
  private light = 0
  private clock = 0

  constructor(
    scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    /** The middle of the opening, half its width, and the lowest place that still counts. */
    private at: () => { x: number; y: number; half: number; foot: number },
    private sideways = 56,
  ) {
    this.ring = scene.add.graphics()
    parent.add(this.ring)
  }

  get spot() {
    return this.at()
  }

  /** Whether a spout is above the opening. Once it is, it may stray a little further before it stops. */
  near({ x, y }: Spot, inside: boolean, share = 1) {
    const { x: cx, y: rim, foot } = this.at()
    const slack = inside ? 16 : 0
    return Math.abs(x - cx) < this.sideways * share + slack && y > rim - 112 - slack && y < foot + slack
  }

  /** The closest place above the opening from which nothing is spilled. */
  above({ x, y }: Spot, height = 10): Spot {
    const { x: cx, y: rim, half } = this.at()
    const room = Math.max(4, half * 0.42)
    return { x: Math.round(Math.max(cx - room, Math.min(cx + room, x))), y: Math.round(Math.max(rim - 76, Math.min(rim - height, y))) }
  }

  /** 0: nothing in the hand. 1: something is on its way. 2: it is there. */
  show(light: 0 | 1 | 2) {
    if (light && !this.light) this.ring.parentContainer.bringToTop(this.ring)
    this.light = light
  }

  tick(seconds: number) {
    this.clock += seconds
    const g = this.ring.clear()
    if (!this.light) return
    const { x, y, half } = this.at()
    const count = 28
    for (let i = 0; i < count; i++) {
      if (this.light === 1 && (i + Math.floor(this.clock * 9)) % 4 > 1) continue
      const a = (i / count) * Math.PI * 2
      g.fillStyle(tint('mango', this.light === 2 ? 4 : 3)).fillRect(Math.round(x + Math.cos(a) * (half + 4)) - 1, Math.round(y + Math.sin(a) * (half + 4) * 0.46) - 1, 3, 2)
    }
  }
}

interface Handling {
  /** Whether hands are free for this. */
  free?: () => boolean
  goal: Goal
  /** Where its contents leave it, measured from its own position. */
  tip?: Spot
  /** Something taken out of the thing, such as a scoop. Without it the thing itself is carried. */
  taken?: () => Scoop
  /** Called when it leaves its place. */
  lifted?: () => void
  /** For single helpings: a tap, or arriving above the goal. Says where it happened if it was carried. */
  drop?: (at: Spot | null) => void
  /** For pouring: starts and says whether anything flows, stops, says whether it flows now, moves the spout with the hand, and hears when it is put down. */
  pour?: { start: (at?: Spot) => boolean; stop: () => void; flows: () => boolean; follow: (spout: Spot, finger: Spot) => void; done?: () => void }
}

/** How far a finger moves before a press becomes a drag, and how long it rests before a press becomes a pour. */
const DRAG = 9
const REST = 0.11
let inHand: Phaser.Scene | null = null

/**
 * Everything on the bench can be used in two ways. Tap it, or hold it to pour. Or pick it up: it follows the finger, and
 * does its work as soon as it is above the goal, without letting go. Pouring stops when it leaves and goes on when it
 * comes back. A scoop gives one helping each time it arrives.
 */
export function carry(kitchen: Kitchen, target: Phaser.GameObjects.Image, body: Thing, on: Handling, pad = 4) {
  const { scene } = kitchen
  const { pour, goal, tip = { x: 0, y: 0 } } = on
  const press = (pointer: Phaser.Input.Pointer) => {
    if (inHand === scene || pour?.flows()) return
    if (on.free?.() === false) {
      // Something is still landing. A finger that stays down gets its turn right after.
      const wait = () => {
        if (pointer.isDown && on.free?.() === false) return
        scene.events.off('update', wait)
        if (pointer.isDown) press(pointer)
      }
      scene.events.on('update', wait)
      scene.events.once('shutdown', () => scene.events.off('update', wait))
      return
    }
    inHand = scene
    const parent = body.parentContainer
    const home = { x: body.x, y: body.y }
    const depth = parent.getIndex(body)
    const finger = () => {
      const { x, y } = fingerAt(scene, pointer)
      return { x: x - parent.getWorldTransformMatrix().tx, y }
    }
    const from = finger()
    let held: Thing | null = null
    let scoop: Scoop | null = null
    let rested = 0
    let inside = false

    const letGo = () => {
      scene.events.off('update', follow)
      scene.events.off('shutdown', letGo)
      goal.show(0)
      inHand = null
    }
    /** Puts everything back where it was. */
    const putBack = (slowly: boolean) => {
      if (!held) return
      const thing = held
      held = null
      const done = () => {
        if (thing !== body) return thing.destroy()
        body.setPosition(home.x, home.y).setData('held', false)
        if (body.parentContainer === parent) parent.moveTo(body, Math.min(depth, parent.length - 1))
      }
      if (slowly) scene.tweens.add({ targets: thing, ...home, duration: 130, ease: 'Quad.out', onComplete: done })
      else done()
    }
    const follow = (_time: number, delta: number) => {
      const at = finger()
      if (!pointer.isDown) {
        const inspecting = target.getData('inspect') && rested >= 0.35
        const tapped = !held && !inspecting
        letGo()
        if (pour) {
          if (held || !kitchen.tapToPour) pour.stop()
          else if (tapped && pour.start()) scene.input.once('pointerdown', () => pour.stop())
        }
        putBack(true)
        pour?.done?.()
        // Holding still to read a name should not add a syrup or start a technique.
        if (tapped) on.drop?.(null)
        return
      }
      if (!held) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < DRAG) {
          const before = rested
          rested += delta / 1000
          // Give unlabelled foam tubs a moment to show their name before a hold pours.
          const delay = target.getData('inspect') ? 0.55 : REST
          if (pour && !kitchen.tapToPour && before < delay && rested >= delay) pour.start()
          return
        }
        pour?.stop()
        on.lifted?.()
        scoop = on.taken?.() ?? null
        held = scoop ?? body
        held.setData('held', true)
        parent.bringToTop(held)
        play('tap', { volume: 0.5 })
      }
      const hand = scoop ? at : { x: home.x + at.x - from.x, y: home.y + at.y - from.y }
      const mouth = { x: hand.x + tip.x, y: hand.y + tip.y }
      // The spout counts, and so does a finger right above the opening.
      const over = goal.near(mouth, inside) || goal.near(at, inside, 0.7)
      const arrived = over && !inside
      const left = inside && !over
      inside = over
      goal.show(over ? 2 : 1)
      if (left) {
        pour?.stop()
        scoop?.fill(true)
      }
      if (arrived && pour && !pour.start(at)) {
        letGo()
        return putBack(true)
      }
      if (arrived && on.drop) {
        if (!scoop) {
          // Bottles and jugs do the rest themselves, from the place where the hand brought them.
          letGo()
          putBack(false)
          return on.drop(at)
        }
        if (scoop.full) {
          scoop.fill(false)
          on.drop(at)
        }
      }
      if (pour?.flows()) pour.follow(goal.above(mouth), at)
      else held.setPosition(Math.round(hand.x), Math.round(hand.y))
    }
    scene.events.on('update', follow)
    scene.events.once('shutdown', letGo)
  }
  return reach(target, { down: press }, pad)
}

/** A scoop in the hand. It gives one helping, and is full again once it has been away. */
export class Scoop extends Phaser.GameObjects.Container {
  private pieces: Phaser.GameObjects.Graphics | Phaser.GameObjects.Image
  full = true

  constructor(scene: Phaser.Scene, ramp: Parameters<typeof shade>[0], tone: number, tea?: Tea) {
    super(scene)
    if (tea) {
      this.pieces = stand(scene.add.image(0, 0, 'props', `scoop-${tea}`), `scoop-${tea}`)
      this.add([stand(scene.add.image(0, 0, 'props', 'scoop'), 'scoop'), this.pieces])
      return
    }
    // Pieces lie in the bowl of the scoop, lighter towards the top left.
    const g = scene.add.graphics()
    this.pieces = g
    const pieces = [[-9, 1, 0], [-3, 2, -0.6], [3, 1, -1], [-6, -4, 1], [0, -4, 0.4], [6, -3, -0.6], [-2, -8, 1.4], [3, -8, 0.6]] as const
    for (const [x, y, up] of pieces) g.fillStyle(tint(ramp, tone - 1.4 + up)).fillRect(x - 3, y - 2, 6, 5).fillRect(x - 2, y - 3, 4, 7).fillStyle(tint(ramp, tone + up)).fillRect(x - 2, y - 2, 4, 4).fillStyle(tint(ramp, tone + 1.6 + up)).fillRect(x - 2, y - 2, 2, 1)
    this.add([scene.add.image(1, -22, 'props', 'spoon'), g])
  }

  fill(full: boolean) {
    this.full = full
    this.pieces.setVisible(full)
  }
}

/** A scoop with something on it, to carry from a tub to the cup. */
export function scoopOf(kitchen: Kitchen, parent: Phaser.GameObjects.Container, ramp: Parameters<typeof shade>[0], tone: number) {
  const scoop = new Scoop(kitchen.scene, ramp, tone)
  parent.add(scoop)
  return scoop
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
export function tray({ scene }: Pick<Kitchen, 'scene'>, parent: Phaser.GameObjects.Container, kind: 'stone' | 'slate', x0: number, y0: number, x1: number, y1: number) {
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

/** Things nobody needs to make a drink, on the parts of the bench that would be bare. */
export function dress({ scene }: Kitchen, parent: Phaser.GameObjects.Container, grounds: Grounds, things: readonly (readonly ['cloth' | 'plant' | 'fruit', number, number])[]) {
  for (const [thing, x, y] of things) {
    const image = stand(scene.add.image(x, y, 'props', `dress-${thing}`), `dress-${thing}`)
    parent.add(image)
    grounds.under(image, { cloth: 54, plant: 24, fruit: 26 }[thing], 0, { box: thing === 'cloth' })
  }
}

/** Spare things along the back ledge, so the bench looks lived in before the shop has much to put there. */
export function wallShelf({ scene }: Kitchen, parent: Phaser.GameObjects.Container, things: readonly string[], x: number) {
  const y = LEDGE
  things.forEach((thing, i) => {
    const at = x + 36 + i * 54
    if (thing !== 'cup') return parent.add(stand(scene.add.image(at, y, 'props', thing), thing))
    // Cups are stacked inside each other.
    for (let k = 0; k < 3; k++) {
      parent.add(new CupView(scene, at, y - k * 6, 'smallR', { layers: [] }))
    }
    return parent
  })
}
