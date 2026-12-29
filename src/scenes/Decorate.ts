import type Phaser from 'phaser'
import { play } from '../audio/audio'
import { DECOR, type Decor } from '../content/decor'
import { buyDecor, place } from '../core/progress'
import { session, settings } from '../game/session'
import { Fx } from '../render/fx'
import { Room } from '../render/room'
import { Button } from '../ui/button'
import { Chip, eveningBar, label, pesos, purse } from '../ui/kit'
import { panel, pinTexture } from '../ui/skin'
import { StageScene } from './stage'

/** Middle of each place in the room, where its marker hangs. */
const SPOTS: Record<string, [number, number]> = {
  mural: [218, 116], neon: [474, 116], sign: [300, 110], shelf: [622, 126], window: [92, 206], tree: [282, 206], rug: [208, 344], bench: [352, 312], planter: [474, 216], cat: [256, 298], tables: [144, 316], chairs: [536, 308], stools: [64, 256], lamps: [352, 100], cups: [600, 356],
}
const SLOT_NAMES: Record<string, string> = {
  mural: 'Wall art', neon: 'Neon', sign: 'Round sign', shelf: 'Alcove', window: 'Window sill', tree: 'Tree', rug: 'Rug', bench: 'Bench', planter: 'Planter', cat: 'A friend', tables: 'Tables', chairs: 'Chairs', stools: 'Window stools', lamps: 'Lamps', cups: 'Counter',
}

/** Pieces that stand low in the room. It slides up for them, out from under the panel. */
const LOW = new Set(['rug', 'bench', 'cat', 'tables', 'chairs', 'stools', 'cups'])
const PANEL = 342

/** The room itself is the shop window: pick a place, try a piece, keep it. */
export class Decorate extends StageScene {
  private room!: Room
  private fx!: Fx
  private panel!: Phaser.GameObjects.Container
  private markers!: Phaser.GameObjects.Container
  private purse!: Chip
  /** Slides the room to the places that are out of sight. */
  private look?: Button
  private slot = 'stools'
  /** How far the room has slid up. */
  private lift = 0

  constructor() {
    super('Decorate')
  }

  create() {
    this.fresh()
    // More counter below the room, for when the room slides up.
    this.add.image(0, 0, 'bench-evening').setOrigin(0)
    this.lift = 0
    this.room = new Room(this, 'evening', session.save.placed)
    this.markers = this.add.container()
    this.panel = this.add.container(70, 0)
    this.purse = purse(this, 638, this.view.top + 11, session.save.money)
    eveningBar(this, 'Decorate')
    this.fx = new Fx(this, this.add.container())
    const open = DECOR.find((d) => d.day <= session.save.day && !session.save.placed[d.slot])
    this.choose(open?.slot ?? 'stools')
  }

  private choose(slot: string) {
    this.slot = slot
    this.room.show('evening', session.save.placed, 0)
    const lift = LOW.has(slot) ? -64 : 0
    if (lift !== this.lift) {
      this.lift = lift
      this.tweens.add({ targets: [this.room, this.markers], y: lift, duration: settings.calm ? 0 : 260, ease: 'Sine.out', onUpdate: () => [this.room, this.markers].forEach((o) => o.setY(Math.round(o.y))) })
    }
    this.draw()
  }

  private draw(trying?: Decor) {
    const { save } = session
    this.purse.setText(pesos(save.money))
    this.markers.removeAll(true)
    this.look?.destroy()
    const hidden: string[] = []
    for (const [slot, [x, y]] of Object.entries(SPOTS)) {
      const day = Math.min(...DECOR.filter((d) => d.slot === slot).map((d) => d.day))
      if (day > save.day) continue
      const on = slot === this.slot
      // Places above the screen or behind the panel are out of sight. The button below brings them back.
      if (y + this.lift > PANEL - 14 || y + this.lift < this.view.top + 14) {
        hidden.push(slot)
        continue
      }
      const pin = this.add.image(x, y, pinTexture(this, on, Boolean(save.placed[slot])))
      const touch = this.add.zone(pin.x, pin.y, 34, 34).setInteractive().on('pointerdown', () => (play('tap'), this.choose(slot)))
      this.markers.add([pin, touch])
    }
    const other = hidden.find((slot) => LOW.has(slot) === (this.lift === 0))
    if (other) this.look = new Button(this, 522, PANEL - 34, this.lift ? 'Up to the walls' : 'Down to the floor', { width: 112, height: 28, font: 'small', ramp: 'wall', onTap: () => this.choose(other) })
    this.panel.removeAll(true)
    const y = PANEL
    this.panel.add(panel(this, 0, y, 564, 60))
    this.panel.add(label(this, 12, y + 7, SLOT_NAMES[this.slot] ?? '', { font: 'big', ramp: 'red', step: 1 }))
    DECOR.filter((d) => d.slot === this.slot).forEach((item, i) => {
      const x = 134 + i * 144
      const owned = save.decor.includes(item.id)
      const placed = save.placed[item.slot] === item.style
      const later = item.day > save.day && !owned
      this.panel.add(label(this, x + 4, y + 8, item.name, { width: 134, ramp: trying === item ? 'red' : 'ink', step: 1 }))
      if (later) {
        this.panel.add(label(this, x + 4, y + 34, `From day ${item.day}`, { ramp: 'stone', step: 1 }))
        return
      }
      const text = placed ? 'Put away' : owned ? 'Place' : trying === item ? `Buy ${pesos(item.price)}` : `Try ${pesos(item.price)}`
      this.panel.add(
        new Button(this, x, y + 26, text, {
          width: 134, height: 28, font: 'small', ramp: placed ? 'wall' : owned ? 'teal' : trying === item ? 'mango' : 'wall',
          onTap: () => (owned ? this.put(item) : trying === item ? this.buy(item) : this.tryOut(item)),
        }).setEnabled(owned || trying !== item || save.money >= item.price),
      )
    })
  }

  private tryOut(item: Decor) {
    this.room.show('evening', { ...session.save.placed, [item.slot]: item.style }, 0)
    this.land(item)
    this.draw(item)
  }

  private land(item: Decor) {
    const [x, y] = SPOTS[item.slot]!
    play('place')
    this.fx.show('dust', x, y + this.lift + 26, { fps: 15 })
  }

  private put(item: Decor) {
    session.save = place(session.save, item.id)
    void session.keep()
    this.land(item)
    this.choose(item.slot)
  }

  private buy(item: Decor) {
    const next = buyDecor(session.save, item)
    if (!next) return play('oops')
    session.save = next
    void session.keep()
    play('buy')
    const [x, y] = SPOTS[item.slot]!
    this.fx.show('burst', x, y + this.lift, { fps: 16 })
    this.fx.petals(this.view, 12)
    this.choose(item.slot)
  }

  update(_time: number, delta: number) {
    this.room.update(delta)
    this.fx.update(delta)
  }
}
