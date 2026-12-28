import type { Pace } from '../core/progress'
import { play } from '../audio/audio'
import { BRAND } from '../brand'
import { session } from '../game/session'
import { keepData } from '../platform/storage'
import { Button } from '../ui/button'
import { textBox } from '../ui/input'
import { heading, label } from '../ui/kit'
import { paperTexture } from '../ui/skin'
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

  // Keyboards change the window's size, so this screen stays as it is until it is left.
  protected override layout() {}

  create({ slot = 0 }: { slot?: number }) {
    this.fresh()
    const { view } = this
    this.add.image(0, 0, 'front').setOrigin(0)
    const y = view.top + 34
    this.add.image(view.cx, y, paperTexture(this, 380, 286)).setOrigin(0.5, 0)
    heading(this, view.cx, y + 4, 'Sign the lease')
    const x = view.cx - 160
    label(this, x, y + 34, 'Your name')
    const name = textBox(this, x, y + 46, 150, 'Boss', 14)
    label(this, x + 166, y + 34, 'Name of the shop')
    const shop = textBox(this, x + 166, y + 46, 154, `${BRAND.short} Corner`, 18)
    label(this, x, y + 88, 'How fast should it run? You can change this any time.')
    let pace: Pace = 'standard'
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
    label(this, view.cx, y + 176, `${BRAND.notice}. Not made by or connected to the real shop.`, { align: 0.5, width: 300, ramp: 'stone', step: 1 })
    new Button(this, view.cx - 70, y + 214, 'Open the shop', { width: 140, height: 36, onTap: () => {
      play('fanfare')
      keepData()
      void session.open(slot, name.value.trim() || 'Boss', shop.value.trim() || `${BRAND.short} Corner`, pace)
      name.remove()
      shop.remove()
      this.goTo('Morning')
    } })
    new Button(this, view.left + 12, view.top + 10, 'Back', { font: 'small', ramp: 'wall', onTap: () => this.goTo('Title') })
  }
}
