import { play } from '../audio/audio'
import { session, SLOTS } from '../game/session'
import { exportShop, pickFile, readShop } from '../platform/backup'
import { storageStatus } from '../platform/storage'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { label, pesos } from '../ui/kit'
import { leaseTexture, panel } from '../ui/skin'
import { StageScene } from './stage'

/** Three shops, each with its own save, and a way to keep a copy somewhere else. */
export class Shops extends StageScene {
  constructor() {
    super('Shops')
  }

  create({ message = '' }: { message?: string }) {
    this.fresh()
    const { view } = this
    this.add.image(0, 0, 'front-night').setOrigin(0)
    // The rest of the street goes to sleep, so the three fronts stand out.
    this.add.rectangle(view.left, view.top, view.width, view.height, tint('ink', 0), 0.5).setOrigin(0)
    label(this, view.cx, view.top + 14, 'Your shops', { font: 'huge', align: 0.5, ramp: 'wall', step: 5 })
    const top = view.top + 44 + Math.max(0, Math.round((view.height - 360) / 3))
    for (let i = 0; i < SLOTS; i++) this.front(i, view.cx - 288 + i * 194, top)
    label(this, view.cx, top + (view.height > 380 ? 300 : 290), message || (storageStatus.working ? 'A backup is a small file. Keep one if the shop matters to you.' : 'This browser is not letting the game save. Try leaving private mode.'), { align: 0.5, width: 540, ramp: 'wall', step: 5 })
    new Button(this, view.left + 12, view.top + 10, 'Back', { font: 'small', ramp: 'wall', onTap: () => this.goTo('Title') })
  }

  /** One of the three places in the street: lit when it is yours, dark and to let when it is not. */
  private front(index: number, x: number, y: number) {
    const slot = session.slots[index]
    const colour = ['mango', 'teal', 'pink'][index]!
    this.add.image(x, y, 'title', `shop-${slot ? 'open' : 'lease'}-${colour}`).setOrigin(0)
    const cx = x + 94
    const under = y + 208
    if (!slot) {
      label(this, cx, y + 30, 'For lease', { font: 'big', align: 0.5, ramp: 'stone', step: 1 })
      this.add.image(x + 65, y + 122, leaseTexture(this)).setOrigin(0.5)
      new Button(this, x + 12, under, 'Open a shop', { width: 164, height: 34, onTap: () => this.goTo('Names', { slot: index }) })
      new Button(this, x + 12, under + 40, 'Use a backup', { width: 164, height: 28, font: 'small', ramp: 'wall', onTap: () => void this.restore(index) })
      return
    }
    const { save } = slot
    // A long name is set in smaller letters, so that it stays on its board.
    const long = save.shop.length > 13
    label(this, cx, y + (long ? 33 : 30), save.shop, { font: long ? 'small' : 'big', align: 0.5, ramp: 'red', step: 1 })
    // Tapping the shop itself opens it too.
    const enter = () => {
      session.slot = index
      this.goTo(slot.today?.day === save.day ? 'Shop' : 'Morning')
    }
    this.add.zone(x + 6, y + 50, 176, 150).setOrigin(0).setInteractive().on('pointerup', enter)
    new Button(this, x + 12, under, `Day ${save.day}`, { width: 164, height: 44, note: `${save.name}, ${pesos(save.money)}`, onTap: enter })
    new Button(this, x + 12, under + 49, 'Back up', { width: 80, height: 28, font: 'small', ramp: 'wall', onTap: () => void exportShop(slot) })
    new Button(this, x + 96, under + 49, 'Close', { width: 80, height: 28, font: 'small', ramp: 'wall', onTap: () => this.confirm(index, `Close ${save.shop} and delete its save? This cannot be undone.`, async () => {
      if (!await session.remove(index)) return void this.scene.restart({ message: 'Could not close the shop. Reopen and try again.' })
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
    if (!await session.restore(index, slot)) {
      this.scene.restart({ message: 'Could not save the backup. Reopen and try again.' })
      return
    }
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
