import { BRAND } from '../brand'
import { street } from '../game/assets'
import { Button } from '../ui/button'
import { heading, label } from '../ui/kit'
import { panel } from '../ui/skin'
import { StageScene } from './stage'

const TEXT = [
  `${BRAND.title} is an unofficial fan project, made for fun. It is not made by, paid for by or connected to the real shop. Go and drink their tea. It is better than pixels.`,
  'Made by Zneb.',
  'The pictures are sculpted by scripts in Blender and turned into pixels by code written for this game, which plays the music too. The large letters are based on Jersey 10 by Sarah Cadigan-Fried, under the SIL Open Font License.',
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
    panel(this, view.cx, y, 400, 226, 0.5)
    heading(this, view.cx, y + 4, 'About', 'teal')
    let line = y + 34
    for (const text of TEXT) line += label(this, view.cx, line, text, { align: 0.5, width: 350 }).height + 12
    new Button(this, view.cx - 45, y + 184, 'Back', { width: 90, height: 30, onTap: () => this.goTo('Title') })
  }
}
