import { BRAND } from '../brand'
import { street } from '../game/assets'
import { Button } from '../ui/button'
import { heading, label } from '../ui/kit'
import { panel } from '../ui/skin'
import { StageScene } from './stage'

const TEXT = [
  `${BRAND.title} is an unofficial fan project, made for fun. It is not made by, paid for by or connected to the real shop. Go and drink their tea. It is better than pixels.`,
  'Made by Zneb.',
  'The pictures start as Blender models and become pixels in code made for this game, which plays the music too. Letters: Baloo 2 by Ek Type and Jersey 10 by Sarah Cadigan-Fried (SIL Open Font License).',
  'Built with Phaser, TypeScript and Vite.',
]

export class Credits extends StageScene {
  constructor() {
    super('Credits')
  }

  create() {
    this.fresh()
    const { view } = this
    this.add.image(0, 0, street()).setOrigin(0)
    const y = view.top + 60
    panel(this, view.cx, y, 400, 240, 0.5)
    heading(this, view.cx, y - 6, 'About', 'teal')
    let line = y + 34
    for (const text of TEXT) line += label(this, view.cx, line, text, { align: 0.5, width: 350 }).height + 12
    new Button(this, view.cx - 45, y + 192, 'Back', { width: 90, height: 30, onTap: () => this.goTo('Title') })
  }
}
