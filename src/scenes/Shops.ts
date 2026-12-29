import { play } from '../audio/audio'
import { chapterFor } from '../content/chapters'
import { street } from '../game/assets'
import { session, SLOTS } from '../game/session'
import { exportShop, pickFile, readShop } from '../platform/backup'
import { storageStatus } from '../platform/storage'
import { Button } from '../ui/button'
import { heading, label, pesos } from '../ui/kit'
import { panel, paperTexture } from '../ui/skin'
import { StageScene } from './stage'

/** Three shops, each with its own save, and a way to keep a copy somewhere else. */
export class Shops extends StageScene {
  constructor() {
    super('Shops')
  }

  create({ message = '' }: { message?: string }) {
    this.fresh()
    const { view } = this
    this.add.image(0, 0, street()).setOrigin(0)
    heading(this, view.cx, view.top + 34, 'Your shops', 'teal')
    for (let i = 0; i < SLOTS; i++) this.card(i, view.cx - 282 + i * 191, view.top + 66)
    this.add.image(view.cx, view.top + 274, paperTexture(this, 500, 28)).setOrigin(0.5, 0)
    label(this, view.cx, view.top + 284, message || (storageStatus.working ? 'A backup is a small file. Keep one if the shop matters to you.' : 'This browser is not letting the game save. Try leaving private mode.'), { align: 0.5, width: 480 })
    new Button(this, view.left + 12, view.top + 10, 'Back', { font: 'small', ramp: 'wall', onTap: () => this.goTo('Title') })
  }

  private card(index: number, x: number, y: number) {
    const slot = session.slots[index]
    this.add.image(x, y, paperTexture(this, 182, 200)).setOrigin(0)
    const restore = () => void this.restore(index)
    if (!slot) {
      label(this, x + 91, y + 48, 'For lease', { font: 'big', align: 0.5, ramp: 'stone', step: 1 })
      new Button(this, x + 21, y + 92, 'Open a shop', { width: 140, height: 32, onTap: () => this.goTo('Names', { slot: index }) })
      new Button(this, x + 21, y + 134, 'Use a backup', { width: 140, font: 'small', ramp: 'wall', onTap: restore })
      return
    }
    const { save } = slot
    label(this, x + 91, y + 12, save.shop, { font: 'big', align: 0.5, ramp: 'red', step: 1, width: 164 })
    label(this, x + 91, y + 36, `Run by ${save.name}`, { align: 0.5 })
    label(this, x + 91, y + 52, `Day ${save.day}, ${chapterFor(save.day).title}`, { align: 0.5, ramp: 'teal', step: 1 })
    label(this, x + 91, y + 68, `${pesos(save.money)}   ${save.recipes.length} recipe${save.recipes.length === 1 ? '' : 's'}`, { align: 0.5 })
    new Button(this, x + 21, y + 88, 'Play', { width: 140, height: 32, onTap: () => {
      session.slot = index
      this.goTo(slot.today?.day === save.day ? 'Shop' : 'Morning')
    } })
    new Button(this, x + 21, y + 126, 'Save a backup', { width: 140, font: 'small', ramp: 'wall', onTap: () => void exportShop(slot) })
    new Button(this, x + 21, y + 160, 'Close for good', { width: 140, font: 'small', ramp: 'wall', onTap: () => this.confirm(index, `Close ${save.shop} and delete its save? This cannot be undone.`, async () => {
      await session.remove(index)
      this.scene.restart({ message: 'The shop is closed and its save is gone.' })
    }) })
  }

  private async restore(index: number) {
    const text = await pickFile()
    if (text === null) return
    const slot = readShop(text)
    if (!slot) {
      play('oops')
      this.scene.restart({ message: 'That file is not a shop backup, so nothing was changed.' })
      return
    }
    await session.restore(index, slot)
    play('buy')
    this.scene.restart({ message: `${slot.save.shop} is back.` })
  }

  private confirm(_index: number, question: string, yes: () => Promise<void>) {
    const { view } = this
    const cover = this.add.rectangle(view.left, view.top, view.width, view.height, 0x2e1f2f, 0.6).setOrigin(0).setInteractive()
    const paper = panel(this, view.cx, view.top + 120, 300, 112, 0.5)
    const words = label(this, view.cx, view.top + 138, question, { align: 0.5, width: 260 })
    const parts = [cover, paper, words]
    const no = new Button(this, view.cx - 136, view.top + 186, 'Keep it', { width: 128, height: 32, onTap: () => [...parts, no, go].forEach((p) => p.destroy()) })
    const go = new Button(this, view.cx + 8, view.top + 186, 'Delete', { width: 128, height: 32, ramp: 'red', onTap: () => void yes() })
  }
}
