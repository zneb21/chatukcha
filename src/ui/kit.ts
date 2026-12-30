import Phaser from 'phaser'
import { session } from '../game/session'
import { tint, type Ramp } from '../render/palette'
import type { StageScene } from '../scenes/stage'
import { Button } from './button'
import { chipTexture } from './skin'

export function label(scene: Phaser.Scene, x: number, y: number, text: string, options: { font?: 'huge' | 'big' | 'small'; ramp?: Ramp; step?: number; width?: number; align?: 0 | 0.5 | 1 } = {}) {
  const { font = 'small', ramp = 'ink', step = 1, width, align = 0 } = options
  const t = scene.add.bitmapText(Math.round(x), Math.round(y), font, text).setTint(tint(ramp, step)).setOrigin(align, 0)
  if (width) t.setMaxWidth(width)
  if (align === 0.5) t.setCenterAlign()
  // Centred text of odd width would land between two pixels.
  t.setX(Math.round(x - t.width * align)).setOrigin(0)
  return t
}

/** Read the running build, even when the device is offline or an update is waiting. */
export function versionTag(scene: StageScene) {
  const { right, bottom } = scene.view
  const tag = label(scene, right - 14, bottom - 20, 'v' + __APP_VERSION__, { align: 1, ramp: 'wall', step: 5 })
  const back = scene.add.graphics()
  back.fillStyle(tint('ink', 1), 0.9).fillRoundedRect(tag.x - 6, tag.y - 4, tag.width + 12, 18, 5)
  scene.children.moveBelow(back, tag)
  tag.setName('build-version')
}

/** The title of a page, printed on the paper just below its top edge at `y`. */
export const heading = (scene: Phaser.Scene, x: number, y: number, text: string, ramp: Ramp = 'red') => label(scene, x, y + 8, text, { font: 'big', align: 0.5, ramp, step: 1 })

/** The name of a group on a form, with a dotted line to the edge of the page. */
export function band(scene: Phaser.Scene, x: number, y: number, width: number, text: string) {
  const words = label(scene, x + 8, y + 4, text, { ramp: 'red', step: 1 })
  for (let dot = words.x + Math.ceil(words.width) + 6; dot < x + width - 6; dot += 5) scene.add.rectangle(dot, y + 11, 2, 1, tint('mango', 2)).setOrigin(0)
  return words
}

export const pesos = (amount: number) => `₱${Math.round(amount).toLocaleString('en-US')}`

/** A number that matters, on an enamel pill with its picture on the left end. */
export class Chip extends Phaser.GameObjects.Container {
  private words: Phaser.GameObjects.BitmapText
  private plate: Phaser.GameObjects.Image

  constructor(scene: Phaser.Scene, x: number, y: number, icon: string, text: string, public wide = 0) {
    super(scene, Math.round(x), Math.round(y))
    this.words = scene.add.bitmapText(0, 4, 'big', text).setTint(tint('wall', 5))
    this.wide = Math.max(wide, Math.ceil(this.words.width) + 44)
    this.plate = scene.add.image(0, 0, chipTexture(scene, this.wide)).setOrigin(0)
    this.add([this.plate, scene.add.image(13, 12, 'props', icon), this.words])
    this.setText(text)
    scene.add.existing(this)
  }

  setText(text: string) {
    this.words.setText(text)
    const needed = Math.ceil(this.words.width) + 44
    if (needed > this.wide) {
      // In steps, because a number that counts up would need a new plate for every digit.
      this.wide = Math.ceil(needed / 8) * 8
      this.plate.setTexture(chipTexture(this.scene, this.wide))
    }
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
    const button = new Button(scene, x, 413, text, { height: 30, icon, ramp: on ? 'teal' : 'wall', onTap: () => !on && go() })
    x += button.width + 5
  }
  const next = new Button(scene, 0, 412, `Day ${session.save.day}`, { height: 32, icon: 'icon-next', onTap: () => scene.goTo('Morning') })
  next.setX(638 - next.width)
}
