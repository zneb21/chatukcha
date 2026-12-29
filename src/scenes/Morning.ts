import { play, playMusic } from '../audio/audio'
import { chapterFor } from '../content/chapters'
import { drinkById } from '../content/menu'
import { customersFor, planDay, seated } from '../core/day'
import { goalOf, isRainy, rankFor, specialOf, starsOf, themeOf, turnWeek } from '../core/endless'
import { session } from '../game/session'
import { Fx } from '../render/fx'
import { Room } from '../render/room'
import { Button } from '../ui/button'
import { label, pesos } from '../ui/kit'
import { letterBoard } from '../ui/skin'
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
    const opening = chapter.from === save.day
    const theme = themeOf(save)
    playMusic(theme?.music ?? chapter.music)
    this.room = new Room(this, isRainy(save) ? 'rain' : 'morning', save.placed, save.day, seated(save.day, planDay(save)))
    const { cx, top } = this.view
    const width = 316
    const card = this.add.container(cx, 0)
    // White letters pressed into the felt, the way the shop writes its news.
    const sign = label(this, 0, 6, opening ? `Chapter ${chapter.number}` : `Day ${save.day}`, { font: 'huge', align: 0.5, ramp: 'mango', step: 4 })
    let line = 34
    const write = (text: string, options: Parameters<typeof label>[4] = {}) => {
      const t = label(this, 0, line, text, { align: 0.5, width: width - 36, ramp: 'wall', step: 5, ...options })
      card.add(t)
      line += t.height + 8
    }
    if (opening) {
      write(chapter.title, { font: 'big', ramp: 'pink', step: 4 })
      for (const news of chapter.news) write(news)
    } else if (theme && week.begins) {
      write(theme.name, { font: 'big', ramp: 'pink', step: 4 })
      write(theme.text)
    } else write(THOUGHTS[save.day % THOUGHTS.length]!, { font: 'big' })
    const special = specialOf(save)
    const goal = goalOf(save)
    const stars = starsOf(save)
    if (week.reward) write(`Goal met! ${pesos(week.reward)} and star number ${stars}. ${rankFor(stars) === rankFor(stars - 1) ? '' : `People call you ${rankFor(stars)} now.`}`.trim(), { ramp: 'moss', step: 4 })
    if (opening && theme) write(`${theme.name}: ${theme.text}`, { ramp: 'mango', step: 4 })
    if (goal) write(week.begins ? `${goal.text} this week to earn a star.` : `${theme?.name ?? 'This week'}, ${goal.daysLeft === 1 ? 'last day' : `${goal.daysLeft} days left`}. ${goal.text}: ${goal.done} of ${goal.target}${goal.done >= goal.target ? '. Star earned!' : ''}`)
    if (special) write(`Today's special, with better tips: ${drinkById(special).name}`, { ramp: 'mango', step: 4 })
    const fresh = save.board.filter((id) => !(id in save.stats.best))
    if (fresh.length && save.day > 1 && !special) write(`New on the menu: ${fresh.map((id) => drinkById(id).name).join(', ')}`, { ramp: 'moss', step: 4 })
    // The sheet is as tall as today's news.
    const height = line + 64
    const y = top + Math.round((this.view.height - height) / 2) - 14
    card.addAt([letterBoard(this, width, height), sign], 0)
    card.add(this.add.image(-width / 2 + 32, height - 47, 'props', 'icon-people'))
    card.add(label(this, -width / 2 + 48, height - 52, `${customersFor(save)} customers`, { ramp: 'wall', step: 4 }))
    const money = label(this, width / 2 - 22, height - 52, pesos(save.money), { align: 1, ramp: 'wall', step: 4 })
    card.add([money, this.add.image(money.x - 15, height - 47, 'props', 'icon-coin')])
    const open = new Button(this, -60, height - 18, 'Open shop', { width: 120, height: 34, ramp: 'mango', onTap: () => this.goTo('Shop') })
    card.add(open)
    // The shop may have been left before the evening's shopping.
    if (save.day > 1) card.add(new Button(this, 78, height - 13, 'Supplier', { font: 'small', ramp: 'wall', width: 66, onTap: () => this.goTo('Supplier', { tab: 'recipes' }) }))
    card.setY(480)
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
