import { play, playMusic } from '../audio/audio'
import { CHAPTERS, chapterFor } from '../content/chapters'
import { drinkById } from '../content/menu'
import { customersOn, planDay, seated } from '../core/day'
import { goalOf, specialOf, turnWeek } from '../core/endless'
import { session } from '../game/session'
import { Fx } from '../render/fx'
import { Room } from '../render/room'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { heading, label, pesos } from '../ui/kit'
import { panel } from '../ui/skin'
import { StageScene } from './stage'

const THOUGHTS = [
  'Rinse the filter. Hum something.', 'The arcade smells like rain and toast.', 'Somebody left a good luck coin on the counter.', 'New day. Same recipe for being kind.',
  'The kettle is already singing.', 'You found a tiny umbrella in the ice bucket.', 'The neighbours waved this morning.', 'It is going to be an orange day.',
]

/** The card that opens a day, or a whole chapter. */
export class Morning extends StageScene {
  private room!: Room
  private fx!: Fx

  constructor() {
    super('Morning')
  }

  create() {
    this.fresh()
    const week = turnWeek(session.save)
    session.save = week.save
    const { save } = session
    const chapter = chapterFor(save.day)
    const opening = CHAPTERS.find((c) => c.from === save.day)
    playMusic(chapter.music)
    this.room = new Room(this, save.day >= 16 && save.day <= 23 ? 'rain' : 'morning', save.placed, save.day, seated(save.day, planDay(save)))
    const { cx, top } = this.view
    const width = 316
    const card = this.add.container(cx, 0)
    const sign = heading(this, 0, -6, opening ? `Chapter ${chapter.number}` : `Day ${save.day}`, opening ? 'red' : 'teal')
    let line = 28
    const write = (text: string, options: Parameters<typeof label>[4] = {}) => {
      const t = label(this, 0, line, text, { align: 0.5, width: width - 44, ...options })
      card.add(t)
      line += t.height + 8
    }
    if (opening) {
      write(chapter.title, { font: 'big', ramp: 'red', step: 1 })
      for (const news of chapter.news) write(news)
    } else write(THOUGHTS[save.day % THOUGHTS.length]!, { font: 'big' })
    const special = specialOf(save)
    const goal = goalOf(save)
    if (special) write(`Today's special, with better tips: ${drinkById(special).name}`, { ramp: 'red', step: 1 })
    if (week.reward) write(`Last week's goal is done. ${pesos(week.reward)} from the arcade!`, { ramp: 'teal', step: 1 })
    else if (goal) write(`${goal.text} this week: ${goal.done} of ${goal.target}`)
    const fresh = save.board.filter((id) => !(id in save.stats.best))
    if (fresh.length && save.day > 1 && !special) write(`New on the menu: ${fresh.map((id) => drinkById(id).name).join(', ')}`, { ramp: 'teal', step: 1 })
    // The sheet is as tall as today's news.
    const height = line + 62
    const y = top + Math.round((this.view.height - height) / 2) - 14
    card.addAt([panel(this, 0, 0, width, height, 0.5), sign], 0)
    card.add(this.add.rectangle(-width / 2 + 20, height - 58, width - 40, 1, tint('mango', 3)).setOrigin(0))
    card.add(this.add.image(-width / 2 + 32, height - 47, 'props', 'icon-people'))
    card.add(label(this, -width / 2 + 48, height - 52, `${customersOn(save.day)} customers`))
    const money = label(this, width / 2 - 22, height - 52, pesos(save.money), { align: 1 })
    card.add([money, this.add.image(money.x - 15, height - 47, 'props', 'icon-coin')])
    const open = new Button(this, -60, height - 18, 'Open shop', { width: 120, height: 34, ramp: 'mango', onTap: () => this.goTo('Shop') })
    card.add(open)
    // The shop may have been left before the evening's shopping.
    if (save.day > 1) card.add(new Button(this, 78, height - 13, 'Supplier', { font: 'small', ramp: 'wall', width: 66, onTap: () => this.goTo('Supplier', { tab: 'recipes' }) }))
    card.setY(448)
    this.fx = new Fx(this, this.add.container())
    void (async () => {
      await this.wait(350)
      if (opening) play('fanfare')
      else play('page')
      await this.move({ targets: card, y, duration: 420, ease: 'Back.out' })
      if (opening) this.fx.petals(this.view)
    })()
  }

  update(_time: number, delta: number) {
    this.room.update(delta)
    this.fx.update(delta)
  }
}
