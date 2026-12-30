import type { Pace } from '../core/progress'
import { play, playNote } from '../audio/audio'
import { BRAND } from '../brand'
import { street } from '../game/assets'
import { session, settings } from '../game/session'
import { keepData } from '../platform/storage'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { textBox } from '../ui/input'
import { heading, label } from '../ui/kit'
import { letterBoard, panel } from '../ui/skin'
import { StageScene } from './stage'

const PACES: [Pace, string, string][] = [
  ['cozy', 'Cozy', 'Nobody hurries you. Ever.'],
  ['standard', 'Standard', 'Quick service earns better tips.'],
]

/** The lease: who you are, what the shop is called, and how fast it runs. */
export class Names extends StageScene {
  constructor() {
    super('Names')
  }

  // Keep focused DOM inputs alive while the keyboard changes the usable screen.
  private back?: Button
  private form: { y: number }[] = []
  private lastTop = 0
  protected override layout() {
    this.back?.setX(this.view.left + 12)
    for (const part of this.form) part.y += this.view.top - this.lastTop
    this.lastTop = this.view.top
  }

  create({ slot = 0 }: { slot?: number }) {
    this.fresh()
    const { view } = this
    this.add.image(0, 0, street()).setOrigin(0)
    this.lastTop = view.top
    const first = this.children.length
    const y = view.top + 34
    panel(this, view.cx, y, 380, 266, 0.5)
    heading(this, view.cx, y, 'Sign the lease')
    const x = view.cx - 160
    label(this, x, y + 34, 'Your name')
    const name = textBox(this, x, y + 46, 150, 'Boss', 14)
    label(this, x + 166, y + 34, 'Name of the shop')
    const shop = textBox(this, x + 166, y + 46, 154, `${BRAND.short} Corner`, 18)
    label(this, x, y + 88, 'How fast should it run? You can change this any time.')
    let pace: Pace = 'cozy'
    const note = label(this, x, y + 146, '', { ramp: 'teal', step: 1 })
    const buttons = PACES.map(([id, text], i) => new Button(this, x + i * 164, y + 106, text, { width: 156, height: 32, ramp: 'wall', onTap: () => choose(id) }))
    const choose = (id: Pace) => {
      pace = id
      PACES.forEach(([p, , words], i) => {
        buttons[i]!.setRamp(p === id ? 'mango' : 'wall')
        if (p === id) note.setText(words)
      })
    }
    choose(pace)
    new Button(this, view.cx - 70, y + 190, 'Open the shop', { width: 140, height: 36, onTap: () => {
      keepData()
      void session.open(slot, name.value.trim() || 'Boss', shop.value.trim() || `${BRAND.short} Corner`, pace)
      name.remove()
      shop.remove()
      void this.light(session.slots[slot]!.save.shop)
    } })
    const back = new Button(this, view.left + 12, view.top + 10, 'Back', { font: 'small', ramp: 'wall', onTap: () => this.goTo('Title') })
    this.form = this.children.list.slice(first) as (Phaser.GameObjects.GameObject & { y: number })[]
    this.back = back
  }

  /** The name goes up over the door, and its letters light up one after another. */
  private async light(shop: string) {
    const { view } = this
    this.input.enabled = false
    this.form = []
    this.children.removeAll(true)
    this.add.image(0, 0, street()).setOrigin(0)
    const fx = new Fx(this, this.add.container())
    const frame = this.game.loop
    const move = () => fx.update(frame.delta)
    this.events.on('update', move)
    this.events.once('shutdown', () => this.events.off('update', move))
    const [cx, y] = [441, Math.max(view.top + 16, 96)]
    const words = this.add.bitmapText(0, 0, 'huge', shop)
    const width = Math.ceil(words.width)
    words.destroy()
    letterBoard(this, width + 28, 24).setPosition(cx - Math.round(width / 2) - 22, y - 20)
    let x = cx - Math.round(width / 2)
    const letters = [...shop].map((letter, i) => {
      // Measured with the letters before it, so that the spacing stays as the font wants it.
      const t = this.add.bitmapText(x, y + 1, 'huge', letter).setTint(tint('teal', 2))
      const before = this.add.bitmapText(0, 0, 'huge', shop.slice(0, i + 1))
      x = cx - Math.round(width / 2) + Math.round(before.width)
      before.destroy()
      return t
    })
    await this.wait(700)
    for (const [i, letter] of letters.entries()) {
      letter.setTint(tint('mango', 4))
      if (letter.text !== ' ') playNote('scoop', i % 8, 0.8)
      await this.wait(settings.calm ? 20 : 75)
    }
    letters.forEach((letter) => letter.setTint(tint('white', 3)))
    play('fanfare')
    fx.petals(view, 24)
    await this.wait(1500)
    this.input.enabled = true
    this.goTo('Morning')
  }
}
