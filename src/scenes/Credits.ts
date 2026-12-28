import { BRAND } from '../brand'
import { Button } from '../ui/button'
import { heading, label } from '../ui/kit'
import { paperTexture } from '../ui/skin'
import { StageScene } from './stage'

const TEXT = [
  `${BRAND.title} is an unofficial fan project, made for fun. It is not made by, paid for by or connected to the real shop. Go and drink their tea. It is better than pixels.`,
  'Made by Zneb.',
  'Pictures and music are drawn and played by code written for this game. The large letters are based on Jersey 10 by Sarah Cadigan-Fried, under the SIL Open Font License.',
  'Built with Phaser, TypeScript and Vite.',
]

export class Credits extends StageScene {
  constructor() {
    super('Credits')
  }

  create() {
    this.fresh()
    const { view } = this
    this.add.image(0, 0, 'front').setOrigin(0)
    const y = view.top + 60
    this.add.image(view.cx, y, paperTexture(this, 400, 226)).setOrigin(0.5, 0)
    heading(this, view.cx, y + 4, 'About', 'teal')
    let line = y + 34
    for (const text of TEXT) line += label(this, view.cx, line, text, { align: 0.5, width: 350 }).height + 12
    new Button(this, view.cx - 45, y + 184, 'Back', { width: 90, height: 30, onTap: () => this.goTo('Title') })
  }
}
