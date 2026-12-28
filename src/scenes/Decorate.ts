import type Phaser from 'phaser'
import { play } from '../audio/audio'
import { DECOR, type Decor } from '../content/decor'
import { buyDecor, place } from '../core/progress'
import { session } from '../game/session'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Room } from '../render/room'
import { Button } from '../ui/button'
import { eveningBar, label, pesos } from '../ui/kit'
import { paperTexture } from '../ui/skin'
import { StageScene } from './stage'

/** Middle of each place in the room, where its marker hangs. */
const SPOTS: Record<string, [number, number]> = {
  mural: [275, 138], neon: [452, 138], sign: [530, 130], shelf: [622, 170], window: [112, 228], tree: [358, 120], rug: [374, 322], bench: [470, 232], planter: [300, 190], cat: [394, 238], tables: [302, 282], chairs: [488, 290], stools: [88, 290], lamps: [300, 78], cups: [600, 356],
}
const SLOT_NAMES: Record<string, string> = {
  mural: 'Wall art', neon: 'Neon', sign: 'Round sign', shelf: 'Alcove', window: 'Window sill', tree: 'Tree', rug: 'Rug', bench: 'Bench', planter: 'Planter', cat: 'A friend', tables: 'Tables', chairs: 'Chairs', stools: 'Window stools', lamps: 'Lamps', cups: 'Counter',
}

/** The room itself is the shop window: pick a place, try a piece, keep it. */
export class Decorate extends StageScene {
  private room!: Room
  private fx!: Fx
  private panel!: Phaser.GameObjects.Container
  private markers!: Phaser.GameObjects.Container
  private purse!: Phaser.GameObjects.BitmapText
  private slot = 'stools'

  constructor() {
    super('Decorate')
  }

  create() {
    this.fresh()
    this.room = new Room(this, 'evening', session.save.placed)
    this.markers = this.add.container()
    this.panel = this.add.container(66, 0)
    this.add.image(638, this.view.top + 11, paperTexture(this, 96, 26)).setOrigin(1, 0)
    this.add.image(554, this.view.top + 24, 'props', 'icon-coin')
    this.purse = label(this, 626, this.view.top + 20, '', { align: 1 })
    eveningBar(this, 'Decorate')
    this.fx = new Fx(this, this.add.container())
    const open = DECOR.find((d) => d.day <= session.save.day && !session.save.placed[d.slot])
    this.choose(open?.slot ?? 'stools')
  }

  private choose(slot: string) {
    this.slot = slot
    this.room.show('evening', session.save.placed, 0)
    this.draw()
  }

  private draw(trying?: Decor) {
    const { save } = session
    this.purse.setText(pesos(save.money)).setX(626 - this.purse.width)
    this.markers.removeAll(true)
    for (const [slot, [x, y]] of Object.entries(SPOTS)) {
      const day = Math.min(...DECOR.filter((d) => d.slot === slot).map((d) => d.day))
      if (day > save.day) continue
      const on = slot === this.slot
      const pin = this.add.rectangle(x, Math.max(y, this.view.top + 60), on ? 16 : 12, on ? 16 : 12, tint(on ? 'mango' : save.placed[slot] ? 'teal' : 'wall', on ? 3 : save.placed[slot] ? 2 : 5)).setStrokeStyle(2, tint('ink', 1)).setAngle(45)
      const touch = this.add.zone(pin.x, pin.y, 34, 34).setInteractive().on('pointerdown', () => (play('tap'), this.choose(slot)))
      this.markers.add([pin, touch])
    }
    this.panel.removeAll(true)
    const y = 326
    this.panel.add(this.add.image(0, y, paperTexture(this, 572, 82)).setOrigin(0))
    this.panel.add(label(this, 12, y + 9, SLOT_NAMES[this.slot] ?? '', { font: 'big', ramp: 'red', step: 1 }))
    DECOR.filter((d) => d.slot === this.slot).forEach((item, i) => {
      const x = 118 + i * 150
      const owned = save.decor.includes(item.id)
      const placed = save.placed[item.slot] === item.style
      const later = item.day > save.day && !owned
      this.panel.add(label(this, x, y + 10, item.name, { width: 142, ramp: trying === item ? 'red' : 'ink', step: 1 }))
      if (later) {
        this.panel.add(label(this, x, y + 48, `From day ${item.day}`, { ramp: 'stone', step: 1 }))
        return
      }
      const text = placed ? 'Put away' : owned ? 'Place' : trying === item ? `Buy ${pesos(item.price)}` : `Try ${pesos(item.price)}`
      this.panel.add(
        new Button(this, x, y + 42, text, {
          width: 136, height: 28, font: 'small', ramp: placed ? 'wall' : owned ? 'teal' : trying === item ? 'mango' : 'wall',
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
    this.fx.show('dust', x, y + 26, { fps: 15 })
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
    this.fx.show('burst', x, y, { fps: 16 })
    this.fx.petals(this.view, 12)
    this.choose(item.slot)
  }

  update(_time: number, delta: number) {
    this.room.update(delta)
    this.fx.update(delta)
  }
}
