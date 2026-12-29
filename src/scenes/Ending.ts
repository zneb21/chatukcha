import Phaser from 'phaser'
import { play, playMusic, playNote } from '../audio/audio'
import { allCharacters } from '../core/day'
import { photoDue, rankFor, starsOf } from '../core/endless'
import { session } from '../game/session'
import { giveFile } from '../platform/files'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { hasLook, Person } from '../render/person'
import { Room } from '../render/room'
import { Button } from '../ui/button'
import { label } from '../ui/kit'
import { paperTexture } from '../ui/skin'
import { COUNTER } from './Shop'
import { StageScene } from './stage'

/** The last night of the festival, and every fourth week after it: everyone who has a page in the scrapbook squeezes in for one photograph. */
export class Ending extends StageScene {
  private room!: Room
  private fx!: Fx
  private guests: Person[] = []
  private lanterns!: Phaser.GameObjects.Graphics
  private clock = 0

  constructor() {
    super('Ending')
  }

  create() {
    this.fresh()
    const { view } = this
    const { save } = session
    playMusic('music-festival')
    this.room = new Room(this, 'evening', save.placed)
    this.lanterns = this.add.graphics()
    this.fx = new Fx(this, this.add.container())
    this.guests = []
    const cast = allCharacters().filter((c) => (save.beats[c.id] ?? 0) > 0 && hasLook(this, c.id))
    const back = cast.filter((_, i) => i % 2)
    const front = cast.filter((_, i) => i % 2 === 0)
    const line = (list: typeof cast, y: number, inset: number) =>
      list.map((c, i) => {
        const x = view.left + inset + ((view.width - inset * 2) * (i + 0.5)) / list.length
        const person = new Person(this, view.left - 100, y, c.id)
        this.room.people.add(person)
        this.guests.push(person)
        return () => person.walkTo(Math.round(x))
      })
    const walks = [...line(back, COUNTER - 66, 20), ...line(front, COUNTER, 4)]
    void this.play(walks)
  }

  private async play(walks: (() => Promise<void>)[]) {
    const { view } = this
    const { save } = session
    await this.wait(700)
    play('door')
    walks.forEach((walk, i) => this.time.delayedCall(i * 130, () => {
      void walk()
      playNote('scoop', i % 8, 0.4)
    }))
    await this.wait(walks.length * 130 + 1700)
    for (const guest of this.guests) guest.setMood(Math.random() < 0.4 ? 'laugh' : 'happy')
    await this.fx.banner('Everybody, look here!', view.cx, view.top + 40, 'teal', 1300)
    for (const count of ['Isa', 'Dalawa', 'Tatlo']) {
      play('tap')
      await this.fx.banner(count, view.cx, view.top + 40, 'red', 420)
    }
    for (const guest of this.guests) guest.setMood('laugh')
    const flash = this.add.rectangle(view.left, view.top, view.width, view.height, tint('white', 5)).setOrigin(0)
    play('perfect')
    this.fx.freeze(120)
    await this.wait(90)
    flash.destroy()
    this.fx.petals(view, 40)
    this.border()
    const lesson = photoDue(save)
    if (lesson) session.save = { ...save, lessons: [...save.lessons, lesson] }
    void session.keep()
  }

  /** The photograph gets a paper border and the numbers of the first forty days. */
  private border() {
    const { view } = this
    const { save } = session
    const { stats, shop, name } = save
    const first = photoDue(save) === 'ending'
    const stars = starsOf(save)
    const g = this.add.graphics()
    const edge = tint('wall', 5)
    g.fillStyle(edge).fillRect(view.left, view.top, view.width, 10).fillRect(view.left, view.top, 10, view.height).fillRect(view.right - 10, view.top, 10, view.height)
    const y = 448 - 92
    this.add.image(view.left - 4, y, paperTexture(this, view.width + 8, 110)).setOrigin(0)
    label(this, view.left + 24, y + 12, first ? `${shop}, the last night of the festival` : `${shop}, ${save.day - 1} days open`, { font: 'big', ramp: 'red', step: 1 })
    label(this, view.left + 24, y + 38, `${stats.served} drinks. ${stats.bright} brightened days. Longest run: ${stats.longest}.`)
    label(this, view.left + 24, y + 54, first ? `Thank you, ${name}. The story ends here. The shop does not.` : `${stars} ${stars === 1 ? 'star' : 'stars'}. ${rankFor(stars)}.`, { ramp: 'teal', step: 1 })
    const keep = new Button(this, view.right - 176, y + 12, 'Save the photo', { width: 150, height: 30, ramp: 'wall', onTap: () => this.photo([keep, on]) })
    const on = new Button(this, view.right - 176, y + 48, 'Stay open', { width: 150, height: 32, onTap: () => this.goTo('Supplier', { tab: 'recipes' }) })
  }

  private photo(buttons: Button[]) {
    buttons.forEach((b) => b.setVisible(false))
    this.time.delayedCall(60, () =>
      this.game.renderer.snapshot((image) => {
        buttons.forEach((b) => b.setVisible(true))
        if (!(image instanceof HTMLImageElement)) return
        // Four times the size, so it stays sharp wherever it is shared.
        const big = document.createElement('canvas')
        big.width = image.width * 4
        big.height = image.height * 4
        const pen = big.getContext('2d')!
        pen.imageSmoothingEnabled = false
        pen.drawImage(image, 0, 0, big.width, big.height)
        big.toBlob((picture) => {
          if (picture) void giveFile('last-night.png', picture)
        })
        play('buy')
      }),
    )
  }

  update(_time: number, delta: number) {
    this.clock += delta / 1000
    this.room.update(delta)
    this.fx.update(delta)
    for (const guest of this.guests) guest.update(delta)
    // Paper lanterns sway on a string across the ceiling.
    const g = this.lanterns.clear()
    const { left, width, top } = this.view
    const ramps = ['mango', 'red', 'teal', 'pink'] as const
    for (let x = 0; x < width; x += 3) g.fillStyle(tint('ink', 1)).fillRect(left + x, Math.round(top + 14 + Math.sin((x / width) * Math.PI) * 16), 3, 1)
    for (let i = 0; i < 9; i++) {
      const x = left + ((i + 0.5) * width) / 9
      const y = Math.round(top + 14 + Math.sin(((i + 0.5) / 9) * Math.PI) * 16)
      const sway = Math.round(Math.sin(this.clock * 1.4 + i * 1.3) * 1.5)
      const ramp = ramps[i % 4]!
      const lit = Math.sin(this.clock * 5 + i * 7) > -0.92 ? 0 : 1
      for (let r = 0; r < 18; r++) {
        const w = Math.round(6 + Math.sin(((r + 1) / 19) * Math.PI) * 7)
        g.fillStyle(tint('ink', 1)).fillRect(Math.round(x + sway * (r / 10) - w), y + 3 + r, w * 2, 1)
        g.fillStyle(tint(ramp, (r % 4 === 3 ? 2 : 3.4) - lit)).fillRect(Math.round(x + sway * (r / 10) - w) + 1, y + 3 + r, w * 2 - 2, 1)
        g.fillStyle(tint('mango', 5 - lit)).fillRect(Math.round(x + sway * (r / 10)) - 2, y + 3 + r, 4, r > 4 && r < 14 ? 1 : 0)
      }
      g.fillStyle(tint(ramp, 2)).fillRect(Math.round(x + sway * 2) - 1, y + 21, 2, 7)
    }
  }
}
