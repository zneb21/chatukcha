import Phaser from 'phaser'
import type { Bench } from '../core/bench'
import { ICE_LEVEL, SUGAR_LEVEL, type Bottom, type Drink } from '../core/drinks'
import type { Order } from '../core/orders'
import { play } from '../audio/audio'
import { ADDONS } from '../content/menu'
import { settings } from '../game/session'
import { tint } from '../render/palette'
import { BASE_NAMES, EXTRA_NAMES, FLAVOUR_NAMES, TOOL_NAMES } from '../stations/kitchen'
import { paperTexture, ringTexture } from './skin'

const WIDTH = 158
export const SIZE_NAMES = { R: 'Regular', L: 'Large', T: 'Titan' } as const
const SUGAR_NAMES = { signature: 'Signature sweet', lite: 'Half sugar', zero: 'No sugar' } as const
const ICE_NAMES = { regular: 'Regular ice', less: 'Less ice', none: 'No ice' } as const

interface Line {
  text: string
  done: boolean
}

/** What still has to happen for a recipe, in the order it is usually made. */
export function recipeLines(drink: Drink, order: Order | null, bench: Bench | null): Line[] {
  const { recipe } = drink
  const cup = bench?.cup
  const mix = bench?.mix
  const lines: Line[] = []
  const usesMix = recipe.pours.some((p) => p.liquid === 'mix')
  if (usesMix) {
    lines.push({ text: [BASE_NAMES[recipe.base], ...recipe.flavours.map((f) => FLAVOUR_NAMES[f])].join(', '), done: mix?.base === recipe.base && recipe.flavours.every((f) => mix.flavours.includes(f)) })
    lines.push({ text: TOOL_NAMES[recipe.technique], done: Boolean(bench?.mixed && mix?.technique === recipe.technique) })
  }
  const inside = [
    ...(recipe.swirl ? [recipe.swirl] : []),
    ...(Object.entries(recipe.bottoms) as [Bottom, number][]).map(([b]) => b),
  ]
  if (inside.length)
    lines.push({
      text: [...(recipe.swirl ? [EXTRA_NAMES[recipe.swirl]] : []), ...(Object.entries(recipe.bottoms) as [Bottom, number][]).map(([b, n]) => EXTRA_NAMES[b] + (n > 1 ? ` x${n}` : ''))].join(', '),
      done: Boolean(cup) && (!recipe.swirl || (cup?.swirl?.kind === recipe.swirl && cup.swirl.amount >= 0.8)) && (Object.entries(recipe.bottoms) as [Bottom, number][]).every(([b, n]) => (cup?.bottoms[b] ?? 0) >= n),
    })
  if (order?.wish.addon) lines.push({ text: `Add ${ADDONS[order.wish.addon].name}`, done: (cup?.bottoms[order.wish.addon] ?? 0) > (recipe.bottoms[order.wish.addon] ?? 0) })
  if (recipe.pours.length > 1 || !usesMix)
    lines.push({ text: `Pour ${recipe.pours.map((p) => (p.liquid === 'mix' ? 'the mix' : BASE_NAMES[p.liquid].toLowerCase())).join(', then ')}`, done: recipe.pours.every((p, i) => cup?.pours[i]?.liquid === p.liquid && cup.pours[i]!.amount >= p.amount * 0.95) })
  const above = [...(recipe.foam ? [recipe.foam] : []), ...recipe.tops]
  if (above.length)
    lines.push({
      text: above.map((a) => EXTRA_NAMES[a]).join(', ') + (recipe.torch ? ', torch it' : ''),
      done: (!recipe.foam || (cup?.foam?.kind === recipe.foam && cup.foam.amount >= 0.77)) && recipe.tops.every((t) => cup?.tops.includes(t)) && (!recipe.torch || (cup?.torch ?? 0) >= 0.85),
    })
  return lines
}

/** The order slip. One side has the customer's words, the other the pinned recipe. */
export class Slip extends Phaser.GameObjects.Container {
  private side: 'order' | 'recipe' = 'order'
  private order: Order | null = null
  private extra = ''
  private now = ''

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private bench: Bench,
    private onBook: () => void,
  ) {
    super(scene, x, y)
    scene.add.existing(this)
  }

  /** Shows a new order. `extra` is what the customer added after being asked. */
  set(order: Order, extra = '') {
    this.order = order
    this.extra = extra
    this.side = 'order'
    this.now = ''
  }

  flip(side: 'order' | 'recipe') {
    this.side = side
    this.now = ''
  }

  refresh(pinned: Drink | null) {
    const { order, scene, side } = this
    if (!order) return
    const { wish } = order
    const { cup, mix, mixed } = this.bench
    const notes: Line[] = [
      { text: SIZE_NAMES[wish.size], done: cup.size === wish.size },
      { text: SUGAR_NAMES[wish.sugar], done: (mixed || wish.sugar !== 'zero') && Math.abs(mix.sweet - SUGAR_LEVEL[wish.sugar]) <= 0.1 },
      { text: ICE_NAMES[wish.ice], done: Boolean(cup.size) && cup.ice === ICE_LEVEL[wish.ice] && (wish.ice !== 'none' || this.bench.level > 0) },
    ]
    // Nothing to sweeten in a drink that is poured straight from the carton.
    if (pinned && !pinned.recipe.pours.some((p) => p.liquid === 'mix')) notes.splice(1, 1)
    let recipe = side === 'recipe' && pinned ? recipeLines(pinned, order, this.bench) : []
    // A long recipe drops what is done, so the paper never covers the bench.
    if (recipe.reduce((rows, l) => rows + Math.ceil(l.text.length / 20), 0) > 4) recipe = recipe.filter((l) => !l.done)
    if (side === 'order' && this.extra && wish.addon) {
      notes.push({ text: 'Add ' + ADDONS[wish.addon].name, done: Boolean(cup.bottoms[wish.addon]) })
    }
    const state = JSON.stringify([this.y, side, notes, recipe, pinned?.id, order.text, this.extra])
    if (state === this.now) return
    this.now = state
    this.removeAll(true)

    const parts: Phaser.GameObjects.GameObject[] = []
    let y = 11
    const write = (text: string, color: number, font: 'small' | 'big' = 'small', x = 10, room = WIDTH - x - 10) => {
      const label = scene.add.bitmapText(x, y, font, text).setTint(color).setMaxWidth(room)
      parts.push(label)
      y += Math.ceil(label.height) + 3
    }
    const line = ({ text, done }: Line) => {
      if (done) parts.push(scene.add.image(15, y + 4, 'props', 'mark-check'))
      else parts.push(scene.add.image(10, y, ringTexture(scene)).setOrigin(0))
      write(text, done ? tint('stone', 1) : tint('ink', 1), 'small', 24)
    }
    if (side === 'recipe' && pinned) {
      write(pinned.name, tint('teal', 1), 'small', 10, WIDTH - 34)
      recipe.forEach(line)
    } else {
      write(this.extra || order.text, tint('ink', 1), settings.largeText && order.text.length < 60 ? 'big' : 'small', 10, WIDTH - (pinned ? 34 : 20))
    }
    y += 2
    for (let x = 10; x < WIDTH - 10; x += 4) parts.push(scene.add.rectangle(x, y, 2, 1, tint('wood', 4)).setOrigin(0))
    y += 5
    notes.forEach(line)
    const height = Math.ceil((y + 9) / 8) * 8
    // Never let the paper intercept taps on the cup row on a short display.
    this.setScale(Math.min(1, (244 - this.y) / height))
    const paper = scene.add.image(0, 0, paperTexture(scene, WIDTH, height, true)).setOrigin(0)
    paper.setInteractive().on('pointerdown', () => {
      play('page')
      if (!pinned) return this.onBook()
      this.flip(side === 'order' ? 'recipe' : 'order')
      this.refresh(pinned)
    })
    this.add([paper, ...parts])
    if (pinned) this.add(scene.add.image(WIDTH - 12, 13, 'props', side === 'order' ? 'icon-book' : 'icon-people'))
  }
}
