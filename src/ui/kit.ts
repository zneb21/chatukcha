import Phaser from 'phaser'
import { session } from '../game/session'
import { tint, type Ramp } from '../render/palette'
import type { StageScene } from '../scenes/stage'
import { Button } from './button'
import { bandTexture, chipTexture, signTexture } from './skin'

export function label(scene: Phaser.Scene, x: number, y: number, text: string, options: { font?: 'huge' | 'big' | 'small'; ramp?: Ramp; step?: number; width?: number; align?: 0 | 0.5 | 1 } = {}) {
  const { font = 'small', ramp = 'ink', step = 1, width, align = 0 } = options
  const t = scene.add.bitmapText(Math.round(x), Math.round(y), font, text).setTint(tint(ramp, step)).setOrigin(align, 0)
  if (width) t.setMaxWidth(width)
  if (align === 0.5) t.setCenterAlign()
  // Centred text of odd width would land between two pixels.
  t.setX(Math.round(x - t.width * align)).setOrigin(0)
  return t
}

/** A heading on a sign with light bulbs. */
export function heading(scene: Phaser.Scene, x: number, y: number, text: string, ramp: Ramp = 'red') {
  const words = scene.add.bitmapText(0, 0, 'big', text).setTint(tint('wall', 5))
  const cloth = scene.add.image(0, 0, signTexture(scene, Math.ceil(words.width) + 48, ramp))
  words.setPosition(-Math.round(words.width / 2), -9)
  return scene.add.container(x, y, [cloth, words])
}

/** A short title on a dark strip, as on the printed menu. */
export function band(scene: Phaser.Scene, x: number, y: number, width: number, text: string) {
  scene.add.image(x, y, bandTexture(scene, width)).setOrigin(0)
  return label(scene, x + 14, y + 5, text, { ramp: 'wall', step: 5 })
}

export const pesos = (amount: number) => `₱${Math.round(amount).toLocaleString('en-US')}`

/** A number that matters, on an enamel pill with its picture on the left end. */
export class Chip extends Phaser.GameObjects.Container {
  private words: Phaser.GameObjects.BitmapText

  constructor(scene: Phaser.Scene, x: number, y: number, icon: string, text: string, readonly wide = 0) {
    super(scene, Math.round(x), Math.round(y))
    this.words = scene.add.bitmapText(0, 4, 'big', text).setTint(tint('wall', 5))
    this.wide = Math.max(wide, Math.ceil(this.words.width) + 44)
    this.add([scene.add.image(0, 0, chipTexture(scene, this.wide)).setOrigin(0), scene.add.image(13, 12, 'props', icon), this.words])
    this.setText(text)
    scene.add.existing(this)
  }

  setText(text: string) {
    this.words.setText(text)
    // The number stands in the middle of what the picture leaves free.
    this.words.setX(Math.round(26 + (this.wide - 38 - this.words.width) / 2))
    return this
  }
}

/** What is in the till. */
export function purse(scene: Phaser.Scene, right: number, y: number, amount: number, width = 104) {
  const chip = new Chip(scene, 0, y, 'icon-coin', pesos(amount), width)
  return chip.setX(right - chip.wide)
}

/** Moves between the evening screens. */
export function eveningBar(scene: StageScene, active: 'Supplier' | 'Decorate' | 'Book', tab?: 'recipes' | 'tools' | 'board') {
  const items: { text: string; icon: string; on: boolean; go: () => void }[] = [
    { text: 'Recipes', icon: 'icon-book', on: active === 'Supplier' && tab === 'recipes', go: () => scene.scene.start('Supplier', { tab: 'recipes' }) },
    { text: 'Tools', icon: 'icon-mix', on: active === 'Supplier' && tab === 'tools', go: () => scene.scene.start('Supplier', { tab: 'tools' }) },
    { text: 'Decorate', icon: 'icon-decor', on: active === 'Decorate', go: () => scene.scene.start('Decorate') },
  ]
  if (session.save.recipes.length > 14) items.push({ text: 'Menu', icon: 'icon-build', on: tab === 'board', go: () => scene.scene.start('Supplier', { tab: 'board' }) })
  let x = 66
  for (const { text, icon, on, go } of items) {
    const button = new Button(scene, x, 413, text, { height: 30, icon, ramp: on ? 'mango' : 'wall', onTap: () => !on && go() })
    x += button.width + 5
  }
  const next = new Button(scene, 0, 412, `Day ${session.save.day}`, { height: 32, ramp: 'red', icon: 'icon-next', onTap: () => scene.goTo('Morning') })
  next.setX(638 - next.width)
}
