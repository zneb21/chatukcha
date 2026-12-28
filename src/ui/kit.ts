import type Phaser from 'phaser'
import { session } from '../game/session'
import { tint, type Ramp } from '../render/palette'
import type { StageScene } from '../scenes/stage'
import { Button } from './button'
import { bandTexture, paperTexture, signTexture } from './skin'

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

/** What is in the till, on a small plate. Returns the number, so it can change. */
export function purse(scene: Phaser.Scene, right: number, y: number, amount: number, width = 96) {
  scene.add.image(right - width, y, paperTexture(scene, width, 26)).setOrigin(0)
  scene.add.image(right - width + 14, y + 12, 'props', 'icon-coin')
  return label(scene, right - 11, y + 8, pesos(amount), { align: 1 })
}

/** Moves between the evening screens. */
export function eveningBar(scene: StageScene, active: 'Supplier' | 'Decorate' | 'Book', tab?: 'recipes' | 'tools' | 'board') {
  const items: { text: string; on: boolean; go: () => void }[] = [
    { text: 'Recipes', on: active === 'Supplier' && tab === 'recipes', go: () => scene.scene.start('Supplier', { tab: 'recipes' }) },
    { text: 'Tools', on: active === 'Supplier' && tab === 'tools', go: () => scene.scene.start('Supplier', { tab: 'tools' }) },
    { text: 'Decorate', on: active === 'Decorate', go: () => scene.scene.start('Decorate') },
  ]
  if (session.save.recipes.length > 14) items.push({ text: 'Menu', on: tab === 'board', go: () => scene.scene.start('Supplier', { tab: 'board' }) })
  let x = 68
  for (const { text, on, go } of items) {
    const button = new Button(scene, x, 414, text, { height: 28, ramp: on ? 'mango' : 'wall', onTap: () => !on && go() })
    x += button.width + 5
  }
  const next = new Button(scene, 0, 412, `Day ${session.save.day}`, { height: 32, ramp: 'red', icon: 'icon-next', onTap: () => scene.goTo('Morning') })
  next.setX(638 - next.width)
}
