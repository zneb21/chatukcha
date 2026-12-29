import { play, playMusic, playNote } from '../audio/audio'
import { drinkById } from '../content/menu'
import { CREATION_DAY } from '../core/creation'
import { goalOf, isRainy, photoDue } from '../core/endless'
import { noTakings, session } from '../game/session'
import { Fx } from '../render/fx'
import { Room } from '../render/room'
import { Button } from '../ui/button'
import { label, pesos } from '../ui/kit'
import { paperTexture } from '../ui/skin'
import { BRAND } from '../brand'
import { StageScene } from './stage'

/** The end of the day, printed line by line like a till receipt. */
export class Recap extends StageScene {
  private room!: Room
  private fx!: Fx
  private petals!: Fx

  constructor() {
    super('Recap')
  }

  create() {
    this.fresh()
    const { save } = session
    const day = save.day - 1
    const t = session.current.today?.takings ?? noTakings()
    this.room = new Room(this, isRainy(save, day) ? 'rain' : 'evening', save.placed)
    playMusic('music-title')
    // Petals fall behind the receipt, so the numbers stay readable.
    this.petals = new Fx(this, this.add.container())
    const roll = this.add.container(this.view.cx - 112, 448)
    const height = 264
    roll.add(this.add.image(0, 0, paperTexture(this, 224, height, true)).setOrigin(0))
    const rows: [string, string, 'plain' | 'total'][] = [
      ['Drinks served', String(t.served), 'plain'],
      ['Brightened days', String(t.bright), 'plain'],
      ['Sales', pesos(t.sales), 'plain'],
      ['Ingredients', `-${pesos(t.cost)}`, 'plain'],
      ['Tips', pesos(t.tips), 'plain'],
      ['Earned today', pesos(t.sales - t.cost + t.tips), 'total'],
    ]
    roll.add([
      label(this, 112, 12, BRAND.title, { font: 'big', align: 0.5, ramp: 'red', step: 1 }),
      label(this, 112, 32, `${save.shop}\nEnd of day ${day}`, { align: 0.5, width: 196, ramp: 'stone', step: 1 }),
      label(this, 112, 60, '- - - - - - - - - - - - - - - - -', { align: 0.5, ramp: 'wood', step: 3 }),
    ])
    const lines = rows.map(([name, value, kind], i) => {
      const y = 76 + i * 18 + (kind === 'total' ? 8 : 0)
      const font = kind === 'total' ? 'big' : 'small'
      const pair = [label(this, 18, y, name, { font }), label(this, 206, y, value, { font, align: 1, ramp: kind === 'total' ? 'teal' : 'ink', step: 1 })]
      pair.forEach((p) => p.setVisible(false))
      roll.add(pair)
      return pair
    })
    const best = t.bestDrink ? `Best cup: ${drinkById(t.bestDrink).name}, ${t.bestScore} points` : 'Tomorrow is another pot of tea.'
    // The morning turns the week, so on the last evening the numbers still belong to it.
    const goal = save.week ? goalOf({ ...save, day }) : null
    const foot = label(this, 112, goal ? 204 : 210, goal ? `${best}\n${goal.text}: ${goal.done} of ${goal.target}` : best, { align: 0.5, width: 190, ramp: 'berry', step: 1 }).setVisible(false)
    roll.add(foot)
    this.fx = new Fx(this, this.add.container())
    const button = new Button(this, this.view.cx - 62, 448 - 46, ...this.next())
    button.setVisible(false)

    void (async () => {
      await this.wait(500)
      play('page')
      const top = Math.max(this.view.top + 12, 448 - 54 - height)
      await this.move({ targets: roll, y: top, duration: 620, ease: 'Cubic.out' })
      for (const [i, pair] of lines.entries()) {
        pair.forEach((p) => p.setVisible(true))
        if (i === lines.length - 1) {
          play('coins')
          this.fx.show('flick', this.view.cx + 96, top + 190)
        } else playNote('scoop', i, 0.8)
        await this.wait(190)
      }
      foot.setVisible(true)
      if (t.served && t.bright === t.served) {
        play('fanfare')
        this.petals.petals(this.view)
        void this.fx.banner('Perfect day!', this.view.cx, top - 22, 'teal', 1600)
      }
      button.setVisible(true)
    })()
  }

  /** Most evenings lead to the supplier. Two of them do not. */
  private next(): [string, { height: number; width: number; font: 'small'; onTap: () => void }] {
    const { save } = session
    const button = (text: string, key: string, data?: object): [string, { height: number; width: number; font: 'small'; onTap: () => void }] => [text, { height: 32, width: 124, font: 'small', onTap: () => this.goTo(key, data) }]
    if (photoDue(save)) return button('Step outside', 'Ending')
    if (save.day >= CREATION_DAY && !save.creation) return button('Invent a drink', 'Signature')
    return button('To the supplier', 'Supplier', { tab: 'recipes' })
  }

  update(_time: number, delta: number) {
    this.room.update(delta)
    this.fx.update(delta)
    this.petals.update(delta)
  }
}
