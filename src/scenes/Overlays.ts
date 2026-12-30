import Phaser from 'phaser'
import { play } from '../audio/audio'
import { FRIENDS } from '../content/friends'
import { drinkById } from '../content/menu'
import { allCharacters, friendship } from '../core/day'
import { featured } from '../core/endless'
import type { Drink, Size } from '../core/drinks'
import type { Character } from '../core/story'
import { keepSettings, session, settings, type Settings as Options } from '../game/session'
import { isPhone } from '../platform/device'
import { pwa } from '../platform/pwa'
import { tint } from '../render/palette'
import { hasLook, Person } from '../render/person'
import { Button } from '../ui/button'
import { band, heading, label, pesos } from '../ui/kit'
import { bandTexture, bookPages, knobTexture, nicheTexture, panel, switchTexture, trackTexture } from '../ui/skin'
import { recipeLines } from '../ui/slip'
import { fingerAt, StageScene } from './stage'
import { drinkPicture } from './Supplier'

/** A sheet of paper over the screen it was opened from. */
abstract class Overlay extends StageScene {
  protected from = 'Title'

  protected cover(from: string, width: number, height: number, spine = 0) {
    this.from = from
    this.scene.bringToTop()
    const { view } = this
    this.add.rectangle(view.left, view.top, view.width, view.height, tint('ink', 1), 0.55).setOrigin(0).setInteractive()
    const y = view.top + Math.round((view.height - height) / 2)
    if (spine) bookPages(this, view.cx - width / 2, y, width, height, spine)
    else panel(this, view.cx, y, width, height, 0.5)
    play('page')
    return { x: view.cx - width / 2, y }
  }

  protected back() {
    this.scene.resume(this.from)
    this.scene.stop()
  }
}

export class Pause extends Overlay {
  constructor() {
    super('Pause')
  }

  create({ from }: { from: string }) {
    const { x, y } = this.cover(from, 240, 230)
    heading(this, x + 120, y, 'Kettle is off')
    const row = (i: number, text: string, ramp: 'mango' | 'wall' | 'teal', onTap: () => void) => new Button(this, x + 30, y + 34 + i * 38, text, { width: 180, height: 32, ramp, onTap })
    row(0, 'Back to work', 'mango', () => this.back())
    row(1, 'Recipe book', 'wall', () => this.scene.start('Book', { from }))
    row(2, 'Settings', 'wall', () => this.scene.start('Settings', { from }))
    row(3, 'Leave the shop', 'wall', () => {
      void session.keep()
      this.scene.stop(this.from)
      this.scene.start('Title')
    })
    label(this, x + 120, y + 192, 'Served customers are saved. The drink on the bench is not.', { align: 0.5, width: 212, ramp: 'teal', step: 1 })
  }
}

export class Settings extends Overlay {
  constructor() {
    super('Settings')
  }

  create({ from }: { from: string }) {
    const { x, y } = this.cover(from, 460, 290)
    heading(this, x + 230, y, 'Settings')
    label(this, x + 444, y + 11, { never: '', saving: 'Saving for offline play', saved: 'Plays without wifi' }[pwa.saved], { align: 1, ramp: 'teal', step: 1 })
    band(this, x + 16, y + 24, 428, 'Sound')
    band(this, x + 16, y + 132, 428, 'Comfort')
    const levels: [keyof Options, string][] = [['music', 'Music'], ['effects', 'Sounds'], ['voices', 'Voices']]
    levels.forEach(([key, text], i) => this.slider(x + 24, y + 45 + i * 28, text, key as 'music'))
    const toggles: [keyof Options, string, string][] = [
      ['calm', 'Calm effects', 'No flashes, less motion'],
      ['largeText', 'Large text', 'For conversations'],
      ['leftHanded', 'Left-handed', 'Swaps the buttons'],
      ['tapToPour', 'Tap to pour', 'Tap to start and stop'],
    ]
    toggles.forEach(([key, text, help], i) => {
      const bx = x + 24 + (i % 2) * 212
      const by = y + 159 + Math.floor(i / 2) * 40
      const knob = this.add.image(bx, by + 2, switchTexture(this, Boolean(settings[key]))).setOrigin(0).setName(`switch:${text}`)
      knob.setInteractive(new Phaser.Geom.Rectangle(-4, -6, 200, 36), Phaser.Geom.Rectangle.Contains).on('pointerdown', () => {
        ;(settings[key] as boolean) = !settings[key]
        play('tap')
        void keepSettings()
        knob.setTexture(switchTexture(this, Boolean(settings[key])))
      })
      label(this, bx + 44, by - 3, text, { font: 'big' })
      label(this, bx + 44, by + 15, help, { width: 168, ramp: 'teal', step: 1 })
    })
    const slot = from === 'Title' ? null : session.current
    if (slot) {
      label(this, x + 24, y + 247, 'Pace', { font: 'big' })
      ;(['cozy', 'standard', ...(session.save.day >= 24 ? ['rush' as const] : [])] as const).forEach((pace, i) =>
        new Button(this, x + 66 + i * 76, y + 246, { cozy: 'Cozy', standard: 'Standard', rush: 'Rush' }[pace], { width: 72, font: 'small', ramp: session.save.pace === pace ? 'mango' : 'wall', onTap: () => {
          session.save = { ...session.save, pace }
          void session.keep()
          this.scene.restart({ from })
        } }),
      )
    } else {
      new Button(this, x + 24, y + 246, 'See the welcome again', { font: 'small', ramp: 'wall', onTap: () => {
        this.scene.stop(this.from)
        this.scene.start('Welcome')
      } })
      if (session.latest !== null) {
        const tour = new Button(this, x + 188, y + 246, 'Teach me again', { font: 'small', ramp: 'wall', width: 150, onTap: () => {
          void session.replayTour()
          tour.setText('Ready when you open').setEnabled(false)
        } })
      }
    }
    new Button(this, x + 460 - 94, y + 242, 'Done', { width: 76, height: 32, onTap: () => {
      void keepSettings()
      this.back()
    } })
  }

  private slider(x: number, y: number, text: string, key: 'music' | 'effects' | 'voices') {
    label(this, x, y + 2, text, { font: 'big' })
    const left = x + 72
    const track = this.add.image(left, y + 6, trackTexture(this, 330, settings[key])).setOrigin(0)
    const knob = this.add.image(left, y + 12, knobTexture(this))
    const draw = () => {
      track.setTexture(trackTexture(this, 330, settings[key]))
      knob.setX(left + 10 + Math.round(settings[key] * 310))
    }
    draw()
    const zone = this.add.zone(left - 16, y - 4, 336, 30).setOrigin(0).setInteractive()
    const set = (p: Phaser.Input.Pointer) => {
      const value = Phaser.Math.Clamp(Math.round((fingerAt(this, p).x - left - 10) / 31), 0, 10) / 10
      if (value === settings[key]) return
      settings[key] = value
      draw()
      void keepSettings()
      play(key === 'voices' ? 'voice' : 'tap')
    }
    zone.on('pointerdown', set).on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && set(p))
  }
}

/** The stitched notebook: recipes on one side, people on the other. */
export class Book extends Overlay {
  constructor() {
    super('Book')
  }

  create({ from, pin, menu, tab = 'recipes', page = 0, chosen }: { from: string; pin?: (id: string) => void; menu?: string[]; tab?: 'recipes' | 'people'; page?: number; chosen?: string }) {
    const { x, y } = this.cover(from, 560, 316, 251)
    const ROWS = isPhone() ? 7 : 9
    const rowHeight = isPhone() ? 32 : 25
    const again = (change: object) => this.scene.restart({ from, pin, menu, tab, page, chosen, ...change })
    ;(['recipes', 'people'] as const).forEach((name, i) => {
      if (pin && i === 1) return
      new Button(this, x + 16 + i * 92, y + 15, name === 'recipes' ? 'Recipes' : 'Scrapbook', { width: 88, font: 'small', ramp: tab === name ? 'teal' : 'wall', onTap: () => again({ tab: name, page: 0, chosen: undefined }) })
    })
    const items = tab === 'recipes' ? (pin ? [...new Set([...session.save.board, ...featured(session.save), ...(menu ?? [])])].map(drinkById) : session.save.recipes.map(drinkById)) : allCharacters()
      .filter((c) => friendship(session.save, c.id).visits > 0 && hasLook(this, c.id))
      .sort((a, b) => Number(FRIENDS.includes(b)) - Number(FRIENDS.includes(a)))
    const pages = Math.max(1, Math.ceil(items.length / ROWS))
    const open = items.find((i) => i.id === chosen) ?? items[page * ROWS]
    items.slice(page * ROWS, (page + 1) * ROWS).forEach((item, i) => {
      // Lines on a menu: the name, a row of dots and the price.
      const at = y + 48 + i * rowHeight
      const on = item === open
      if (on) this.add.image(x + 12, at, bandTexture(this, 230, 23)).setOrigin(0)
      const ink = on ? ({ ramp: 'wall', step: 5 } as const) : ({ ramp: 'ink', step: 1 } as const)
      const name = label(this, x + 26, at + 8, item.name, ink)
      const end = 'recipe' in item ? pesos(Math.min(...Object.values(item.prices))) : ((n) => `${n} ${n === 1 ? 'visit' : 'visits'}`)(friendship(session.save, item.id).visits)
      const price = label(this, x + 230, at + 8, end, { align: 1, ...(on ? { ramp: 'mango', step: 4 } : { ramp: 'red', step: 1 }) })
      // The longest names give way to the price. The page beside the list has them in full.
      for (let n = item.name.length; name.x + name.width > price.x - 6 && n > 8; n--) name.setText(`${item.name.slice(0, n).trimEnd()}...`)
      for (let dot = name.x + Math.ceil(name.width) + 5; dot < price.x - 4; dot += 5) this.add.rectangle(dot, at + 14, 2, 1, tint(on ? 'teal' : 'mango', on ? 4 : 2)).setOrigin(0)
      this.add.zone(x + 12, at - 1, 230, rowHeight).setOrigin(0).setInteractive().on('pointerdown', () => {
        play('page')
        again({ chosen: item.id })
      })
    })
    if (pages > 1) {
      new Button(this, x + 16, y + 283, 'Back', { font: 'small', width: 56, ramp: 'wall', onTap: () => again({ page: page - 1, chosen: undefined }) }).setEnabled(page > 0)
      new Button(this, x + 182, y + 283, 'More', { font: 'small', width: 56, ramp: 'wall', onTap: () => again({ page: page + 1, chosen: undefined }) }).setEnabled(page < pages - 1)
      label(this, x + 127, y + 292, `${page + 1} of ${pages}`, { align: 0.5 })
    }
    if (!open) label(this, x + 405, y + 120, tab === 'people' ? 'Nobody has a page yet. Open the shop and meet them.' : '', { align: 0.5, width: 200 })
    else if ('recipe' in open) this.recipe(open, x + 268, y + 22)
    else this.friend(open, x + 268, y + 22)
    if (pin && open) new Button(this, x + 268, y + 274, 'Use this recipe', { width: 160, height: 30, onTap: () => {
      this.back()
      pin(open.id)
    } })
    new Button(this, x + 560 - 86, y + 274, 'Close', { width: 70, height: 30, ramp: 'wall', onTap: () => this.back() })
  }

  private recipe(drink: Drink, x: number, y: number) {
    this.add.image(x, y, nicheTexture(this, 84, 128)).setOrigin(0)
    drinkPicture(this, x + 42, y + 119, drink, false)
    const name = label(this, x + 92, y + 2, drink.name, { font: 'big', width: 176, ramp: 'red', step: 1 })
    label(this, x + 92, y + 10 + name.height, drink.made, { width: 176 })
    const prices = (Object.entries(drink.prices) as [Size, number][]).map(([s, p]) => `${s} ${pesos(p)}`).join('   ')
    label(this, x + 92, y + 92, prices, { ramp: 'teal', step: 1 })
    const best = session.save.stats.best[drink.id]
    label(this, x + 92, y + 108, best === undefined ? 'Not served yet' : `Your best: ${best}`)
    band(this, x, y + 138, 276, 'How it is made')
    let line = y + 162
    recipeLines(drink, null, null).forEach(({ text }, i) => {
      label(this, x + 4, line, String(i + 1), { font: 'big', ramp: 'red', step: 1 })
      line += label(this, x + 20, line, text, { font: 'big', width: 250 }).height + 1
    })
    // Whose usual it is, for people who have already visited.
    const fans = allCharacters().filter((c) => c.usual === drink.id && (session.save.beats[c.id] ?? 0) > 0 && hasLook(this, c.id))
    if (fans.length) label(this, x + 4, y + 252, `The usual for ${fans.map((c) => c.name).join(', ')}`, { width: 180, ramp: 'teal', step: 1 })
  }

  private friend(who: Character, x: number, y: number) {
    // The person stands in a lit alcove. Anything wider than it is cut off.
    this.add.image(x - 6, y - 4, nicheTexture(this, 136, 184)).setOrigin(0)
    const person = new Person(this, x + 62, y + 172, who.id).setMood('happy')
    for (const part of person.list as Phaser.GameObjects.Image[]) part.setCrop(25, 0, 126, 216)
    label(this, x + 142, y + 10, who.name, { font: 'big', ramp: 'red', step: 1 })
    label(this, x + 142, y + 34, `Usual: ${drinkById(who.usual).name}`, { width: 140, ramp: 'teal', step: 1 })
    const seen = session.save.beats[who.id] ?? 0
    const history = friendship(session.save, who.id)
    label(this, x + 142, y + 76, history.visits + (history.visits === 1 ? ' visit' : ' visits'))
    label(this, x + 142, y + 94, 'Story ' + seen + ' of ' + who.story.length)
    const level = Math.min(5, history.happy)
    label(this, x + 142, y + 116, 'Friendship ' + level + ' / 5', { ramp: 'red', step: 1 })
    const meter = this.add.graphics()
    for (let i = 0; i < 5; i++) meter.fillStyle(tint(i < level ? 'teal' : 'wall', 2)).fillRoundedRect(x + 142 + i * 25, y + 134, 22, 8, 2)
    label(this, x + 142, y + 151, level === 5 ? 'Friends for life!' : 'Happy visits fill the bar.', { width: 138, ramp: 'teal', step: 1 })
    // The latest things they said, oldest first, for as long as there is room.
    const said = who.story.slice(0, seen).flatMap((beat) => beat.after.at(-1) ?? []).slice(-3)
    let line = y + 186
    for (const words of said) {
      const t = label(this, x + 4, line, `"${words}"`, { width: 264 })
      line += t.height + 5
      if (line > y + 250) t.setVisible(false)
    }
  }
}
