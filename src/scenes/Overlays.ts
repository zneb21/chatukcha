import Phaser from 'phaser'
import { play } from '../audio/audio'
import { drinkById } from '../content/menu'
import { allCharacters } from '../core/day'
import type { Drink, Size } from '../core/drinks'
import type { Character } from '../core/story'
import { keepSettings, session, settings, type Settings as Options } from '../game/session'
import { tint } from '../render/palette'
import { hasLook, Person } from '../render/person'
import { Button } from '../ui/button'
import { heading, label, pesos } from '../ui/kit'
import { paperTexture } from '../ui/skin'
import { recipeLines } from '../ui/slip'
import { StageScene } from './stage'
import { drinkPicture } from './Supplier'

/** A sheet of paper over the screen it was opened from. */
abstract class Overlay extends StageScene {
  protected from = 'Title'

  protected cover(from: string, width: number, height: number) {
    this.from = from
    this.scene.bringToTop()
    const { view } = this
    this.add.rectangle(view.left, view.top, view.width, view.height, tint('ink', 1), 0.62).setOrigin(0).setInteractive()
    const y = view.top + Math.round((view.height - height) / 2)
    this.add.image(view.cx, y, paperTexture(this, width, height)).setOrigin(0.5, 0)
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
    heading(this, x + 120, y + 4, 'Kettle is off')
    const row = (i: number, text: string, ramp: 'mango' | 'wall' | 'teal', onTap: () => void) => new Button(this, x + 30, y + 34 + i * 38, text, { width: 180, height: 32, ramp, onTap })
    row(0, 'Back to work', 'mango', () => this.back())
    row(1, 'Recipe book', 'wall', () => this.scene.start('Book', { from }))
    row(2, 'Settings', 'wall', () => this.scene.start('Settings', { from }))
    row(3, 'Leave the shop', 'wall', () => {
      void session.keep()
      this.scene.stop(this.from)
      this.scene.start('Title')
    })
    label(this, x + 120, y + 192, 'Served customers are saved. The drink on the bench is not.', { align: 0.5, width: 200, ramp: 'stone', step: 1 })
  }
}

export class Settings extends Overlay {
  constructor() {
    super('Settings')
  }

  create({ from }: { from: string }) {
    const { x, y } = this.cover(from, 440, 300)
    heading(this, x + 220, y + 4, 'Settings', 'teal')
    const levels: [keyof Options, string][] = [['music', 'Music'], ['effects', 'Sounds'], ['voices', 'Voices']]
    levels.forEach(([key, text], i) => this.slider(x + 22, y + 38 + i * 32, text, key as 'music'))
    const toggles: [keyof Options, string, string][] = [
      ['calm', 'Calm effects', 'No flashes, fewer flying things'],
      ['largeText', 'Large text', 'Bigger letters in conversations'],
      ['leftHanded', 'Left-handed', 'Swaps the buttons on the bench'],
      ['tapToPour', 'Tap to pour', 'One tap starts, one tap stops'],
    ]
    toggles.forEach(([key, text, help], i) => {
      const bx = x + 22 + (i % 2) * 202
      const by = y + 144 + Math.floor(i / 2) * 46
      const button = new Button(this, bx, by, '', { width: 30, height: 26, ramp: settings[key] ? 'mango' : 'wall', ...(settings[key] ? { icon: 'icon-check' } : {}), onTap: () => {
        ;(settings[key] as boolean) = !settings[key]
        void keepSettings()
        this.scene.restart({ from })
      } })
      label(this, button.x + 38, by + 3, text, { ramp: 'red', step: 1 })
      label(this, button.x + 38, by + 15, help, { width: 158 })
    })
    const slot = from === 'Title' ? null : session.current
    if (slot) {
      label(this, x + 22, y + 246, 'Pace')
      ;(['cozy', 'standard', ...(session.save.day >= 24 ? ['rush' as const] : [])] as const).forEach((pace, i) =>
        new Button(this, x + 60 + i * 76, y + 238, { cozy: 'Cozy', standard: 'Standard', rush: 'Rush' }[pace], { width: 72, font: 'small', ramp: session.save.pace === pace ? 'mango' : 'wall', onTap: () => {
          session.save = { ...session.save, pace }
          this.scene.restart({ from })
        } }),
      )
    } else {
      new Button(this, x + 22, y + 238, 'See the welcome again', { font: 'small', ramp: 'wall', onTap: () => {
        this.scene.stop(this.from)
        this.scene.start('Welcome', { page: 0 })
      } })
      if (session.latest !== null) {
        const tour = new Button(this, x + 172, y + 238, 'Tour the shop again', { font: 'small', ramp: 'wall', width: 144, onTap: () => {
          void session.replayTour()
          tour.setText('Ready when you open').setEnabled(false)
        } })
      }
    }
    new Button(this, x + 440 - 98, y + 262 - 26, 'Done', { width: 76, height: 32, onTap: () => {
      void keepSettings()
      this.back()
    } })
  }

  private slider(x: number, y: number, text: string, key: 'music' | 'effects' | 'voices') {
    label(this, x, y + 8, text)
    const g = this.add.graphics()
    const left = x + 60
    const draw = () => {
      g.clear()
      for (let i = 0; i < 10; i++) g.fillStyle(tint('ink', 1)).fillRect(left + i * 32, y, 29, 22).fillStyle(settings[key] * 10 > i + 0.5 ? tint('mango', 2 + (i % 2)) : tint('wall', 2)).fillRect(left + 1 + i * 32, y + 1, 27, 20)
    }
    draw()
    const zone = this.add.zone(left - 16, y - 4, 336, 30).setOrigin(0).setInteractive()
    const set = (p: Phaser.Input.Pointer) => {
      const value = Phaser.Math.Clamp(Math.ceil((p.worldX - left) / 32), 0, 10) / 10
      if (value === settings[key]) return
      settings[key] = value
      draw()
      void keepSettings()
      play(key === 'voices' ? 'voice' : 'tap')
    }
    zone.on('pointerdown', set).on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && set(p))
  }
}

const ROWS = 9

/** The stitched notebook: recipes on one side, people on the other. */
export class Book extends Overlay {
  constructor() {
    super('Book')
  }

  create({ from, pin, tab = 'recipes', page = 0, chosen }: { from: string; pin?: (id: string) => void; tab?: 'recipes' | 'people'; page?: number; chosen?: string }) {
    const { x, y } = this.cover(from, 560, 316)
    const again = (change: object) => this.scene.restart({ from, pin, tab, page, chosen, ...change })
    // Stitches down the spine.
    for (let i = 0; i < 24; i++) this.add.rectangle(x + 250, y + 16 + i * 12, 2, 7, tint('red', 2)).setOrigin(0)
    ;(['recipes', 'people'] as const).forEach((name, i) => {
      if (pin && i === 1) return
      new Button(this, x + 16 + i * 92, y + 12, name === 'recipes' ? 'Recipes' : 'People', { width: 88, font: 'small', ramp: tab === name ? 'mango' : 'wall', onTap: () => again({ tab: name, page: 0, chosen: undefined }) })
    })
    const items = tab === 'recipes' ? (pin ? session.save.board.map(drinkById) : session.save.recipes.map(drinkById)) : allCharacters().filter((c) => (session.save.beats[c.id] ?? 0) > 0 && hasLook(this, c.id))
    const pages = Math.max(1, Math.ceil(items.length / ROWS))
    const open = items.find((i) => i.id === chosen) ?? items[page * ROWS]
    items.slice(page * ROWS, (page + 1) * ROWS).forEach((item, i) => {
      const button = new Button(this, x + 16, y + 44 + i * 26, '', { width: 222, height: 25, ramp: item === open ? 'mango' : 'wall', sound: 'page', onTap: () => again({ chosen: item.id }) })
      const name = label(this, button.x + 10, button.y + 7, item.name)
      name.setDepth(1)
    })
    if (pages > 1) {
      new Button(this, x + 16, y + 283, 'Back', { font: 'small', width: 56, ramp: 'wall', onTap: () => again({ page: page - 1, chosen: undefined }) }).setEnabled(page > 0)
      new Button(this, x + 182, y + 283, 'More', { font: 'small', width: 56, ramp: 'wall', onTap: () => again({ page: page + 1, chosen: undefined }) }).setEnabled(page < pages - 1)
      label(this, x + 127, y + 292, `${page + 1} of ${pages}`, { align: 0.5 })
    }
    if (!open) label(this, x + 405, y + 120, tab === 'people' ? 'Nobody has a page yet. Open the shop and meet them.' : '', { align: 0.5, width: 200 })
    else if ('recipe' in open) this.recipe(open, x + 268, y + 16)
    else this.friend(open, x + 268, y + 16)
    if (pin && open) new Button(this, x + 268, y + 274, 'Use this recipe', { width: 160, height: 30, onTap: () => {
      this.back()
      pin(open.id)
    } })
    new Button(this, x + 560 - 86, y + 274, 'Close', { width: 70, height: 30, ramp: 'wall', onTap: () => this.back() })
  }

  private recipe(drink: Drink, x: number, y: number) {
    drinkPicture(this, x + 42, y + 124, drink, false)
    label(this, x + 92, y + 8, drink.name, { width: 180, ramp: 'red', step: 1 })
    label(this, x + 92, y + 36, drink.made, { width: 176 })
    const prices = (Object.entries(drink.prices) as [Size, number][]).map(([s, p]) => `${s} ${pesos(p)}`).join('   ')
    label(this, x + 92, y + 78, prices, { ramp: 'teal', step: 1 })
    const best = session.save.stats.best[drink.id]
    label(this, x + 92, y + 94, best === undefined ? 'Not served yet' : `Your best: ${best}`)
    let line = y + 138
    recipeLines(drink, null, null).forEach(({ text }, i) => {
      label(this, x + 4, line, String(i + 1), { ramp: 'red', step: 1 })
      const t = label(this, x + 18, line, text, { width: 250 })
      line += t.height + 6
    })
    // Whose usual it is, for people who have already visited.
    const fans = allCharacters().filter((c) => c.usual === drink.id && (session.save.beats[c.id] ?? 0) > 0 && hasLook(this, c.id))
    if (fans.length) label(this, x + 4, Math.max(line + 8, y + 218), `The usual for ${fans.map((c) => c.name).join(', ')}`, { width: 180, ramp: 'teal', step: 1 })
  }

  private friend(who: Character, x: number, y: number) {
    const person = new Person(this, x + 58, y + 176, who.id).setMood('happy')
    person.setDepth(0)
    this.add.rectangle(x, y + 176, 124, 2, tint('wood', 3)).setOrigin(0)
    label(this, x + 134, y + 10, who.name, { font: 'big', ramp: 'red', step: 1 })
    label(this, x + 134, y + 34, `Usual: ${drinkById(who.usual).name}`, { width: 140, ramp: 'teal', step: 1 })
    const seen = session.save.beats[who.id] ?? 0
    label(this, x + 134, y + 70, `Visits remembered: ${seen}${seen >= who.story.length ? '. You know the whole story.' : ''}`, { width: 140 })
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
