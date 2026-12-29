import Phaser from 'phaser'
import { play, playMusic, playNote } from '../audio/audio'
import { BRAND } from '../brand'
import { street } from '../game/assets'
import { session } from '../game/session'
import { detectTablet, isInstalled, isPhone } from '../platform/device'
import { install, pwa } from '../platform/pwa'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Ride } from '../render/ride'
import { Room } from '../render/room'
import { ART, spout, stand } from '../stations/kitchen'
import { Button } from '../ui/button'
import { heading, label } from '../ui/kit'
import { panel } from '../ui/skin'
import { StageScene } from './stage'

const CARDS = [
  { title: `Welcome to ${BRAND.title}`, text: 'A tiny Thai tea shop in a sunny arcade. It just became yours.' },
  { title: 'Pull. Pour. Brighten a day.', text: 'Tea flies between two pitchers here, and every customer is a small riddle.' },
  { title: 'Make it yours', text: 'Start with a quiet corner. End with a place nobody wants to leave.' },
]
const FULL = { mural: 'sunset', neon: 'sunshine', sign: 'mango', shelf: 'jars', window: 'herbs', tree: 'olive', rug: 'sun', bench: 'cream', planter: 'moss', cat: 'orange', tables: 'marble', chairs: 'orange', stools: 'green', lamps: 'dome', till: 'classic', cups: 'party' }
const INSTALL = {
  ipad: ['Tap the Share button in Safari.', 'Choose Add to Home Screen.', 'Keep Open as Web App switched on, then tap Add.', 'Open the game from its new icon.'],
  android: ['Open the menu in Chrome, the three dots.', 'Choose Add to Home screen, then Install.', 'Open the game from its new icon.'],
}

/** Three postcards, seen once on each tablet, and then how to install. */
export class Welcome extends StageScene {
  private page = 0
  private room: Room | null = null
  private ride: Ride | null = null
  private fx!: Fx
  private picture!: Phaser.GameObjects.Container
  private tea: { g: Phaser.GameObjects.Graphics; upper: Phaser.GameObjects.Image } | null = null
  private clock = 0
  private high = false
  private next = 'Title'

  constructor() {
    super('Welcome')
  }

  create({ page = 0, next = 'Title' }: { page?: number; next?: string }) {
    this.fresh()
    this.page = page
    this.next = next
    this.room = null
    this.ride = null
    this.tea = null
    this.clock = 0
    playMusic('music-title')
    this.picture = this.add.container()
    this.fx = new Fx(this, this.add.container())
    if (page < CARDS.length) this.postcard()
    else this.installHelp()
  }

  private postcard() {
    const { view, page } = this
    const card = CARDS[page]!
    if (page === 0) {
      this.picture.add(this.add.image(0, 0, street()).setOrigin(0))
      this.ride = new Ride(this, street() === 'front-night')
      this.picture.add(this.ride)
      return this.greeting()
    } else if (page === 1) {
      this.picture.add(this.add.image(0, 0, 'bench-morning').setOrigin(0))
      const g = this.add.graphics()
      const upper = this.add.image(0, 0, 'props', 'steel-60')
      const thing = (name: keyof typeof ART, x: number, y: number) => stand(this.add.image(x, y, 'props', name), name)
      const tea = (['thai', 'black', 'green', 'tuki'] as const).map((t, i) => thing(`jar-${t}`, 110 + i * 54, 300))
      const syrups = (['pink', 'cocoa', 'okinawa', 'banana', 'peach', 'blueberry'] as const).map((s, i) => thing(`bottle-${s}`, 262 + i * 36, 166))
      this.picture.add([...syrups, ...tea, thing('carton-milk', 480, 300), thing('tin', 536, 300), thing('ice', 600, 306)])
      this.picture.add([stand(this.add.image(view.cx + 28, 322, 'props', 'steel'), 'steel'), g, upper])
      this.tea = { g, upper }
    } else {
      this.room = new Room(this, 'morning', { till: 'classic' })
      this.picture.add(this.room)
      const slots = Object.entries(FULL)
      slots.forEach((_, i) =>
        this.time.delayedCall(500 + i * 190, () => {
          this.room?.show(i > 11 ? 'evening' : 'morning', Object.fromEntries(slots.slice(0, i + 1)), 0)
          play('place', { volume: 0.4 })
          playNote('scoop', i % 8, 0.4)
        }),
      )
    }
    const y = 362
    const note = this.add.container(view.cx, y)
    note.add(panel(this, 0, 0, 548, 70, 0.5))
    note.add(heading(this, 0, -8, card.title))
    note.add(label(this, 0, 18, card.text, { align: 0.5, width: 384, font: 'big' }))
    note.add(this.dots(0, 58))
    note.setY(470)
    this.tweens.add({ targets: note, y, duration: 380, ease: 'Back.out', delay: 200 })
    note.add(new Button(this, 194, 24, page < 2 ? 'Next' : 'Start', { width: 70, height: 34, onTap: () => this.turn() }))
    if (page < 2) note.add(new Button(this, -264, 28, 'Skip', { font: 'small', ramp: 'wall', width: 56, onTap: () => this.finish() }))
    this.swipe()
  }

  /** The first card stands beside the shop, so nothing covers it. */
  private greeting() {
    const { view } = this
    const width = 214
    const x = Math.max(view.left + 12, 62) + width / 2
    const y = view.top + 34
    const card = this.add.container(x - 300, y)
    card.add(panel(this, 0, 0, width, 162, 0.5))
    card.add(heading(this, 0, -6, BRAND.title))
    card.add(label(this, 0, 18, CARDS[0]!.text, { align: 0.5, width: 180, font: 'big' }))
    card.add(this.dots(0, 100))
    card.add(new Button(this, -92, 116, 'Skip', { font: 'small', ramp: 'wall', width: 62, height: 30, onTap: () => this.finish() }))
    card.add(new Button(this, -22, 114, 'Step inside', { width: 114, height: 34, onTap: () => this.turn() }))
    this.tweens.add({ targets: card, x, duration: 420, ease: 'Back.out', delay: 250 })
    this.swipe()
  }

  private dots(x: number, y: number) {
    return CARDS.map((_, i) => this.add.rectangle(x - 16 + i * 16, y, 8, 4, tint(i === this.page ? 'red' : 'wood', i === this.page ? 1.6 : 5)))
  }

  /** Postcards can also be swiped. */
  private swipe() {
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.downX - p.upX > 60) this.turn()
    })
  }

  private turn() {
    if (this.page < CARDS.length - 1) this.goTo('Welcome', { page: this.page + 1, next: this.next })
    else this.finish()
  }

  private finish() {
    void session.welcome()
    const tablet = detectTablet(navigator)
    if (!isInstalled() && tablet !== 'computer' && this.next === 'Title') this.goTo('Welcome', { page: CARDS.length })
    else this.goTo(this.next)
  }

  /** Comes before a shop is opened, because the installed iPad app keeps its own saves. */
  private installHelp() {
    const { view } = this
    const tablet = detectTablet(navigator) === 'android' ? 'android' : 'ipad'
    this.picture.add(this.add.image(0, 0, street()).setOrigin(0))
    const y = view.top + 60
    panel(this, view.cx, y, 400, 226, 0.5)
    heading(this, view.cx, y - 6, isPhone() ? 'Keep the shop on your phone' : 'Keep the shop on your tablet', 'teal')
    label(this, view.cx, y + 34, 'As an app it is full screen, plays without internet, and keeps your save safe.', { align: 0.5, width: 340 })
    INSTALL[tablet].forEach((step, i) => {
      label(this, view.cx - 168, y + 70 + i * 26, String(i + 1), { font: 'big', ramp: 'red', step: 1 })
      label(this, view.cx - 144, y + 75 + i * 26, step, { width: 310 })
    })
    if (pwa.canInstall) new Button(this, view.cx - 154, y + 184, 'Install', { width: 120, height: 30, onTap: () => void install() })
    new Button(this, view.cx + (pwa.canInstall ? 0 : -78), y + 184, 'Play here anyway', { width: 156, height: 30, ramp: 'wall', onTap: () => this.goTo('Title') })
  }

  update(_time: number, delta: number) {
    this.clock += delta / 1000
    this.fx.update(delta)
    this.room?.update(delta)
    this.ride?.arrive(Math.min(1, this.clock / 2.4), this.clock)
    if (!this.tea) return
    // The signature pull, looping.
    const { g, upper } = this.tea
    const h = (1 - Math.cos(this.clock * 3)) / 2
    const tip = spout('steel-60')
    const x = this.view.cx + 32
    const y = 236 - h * 116
    upper.setPosition(Math.round(x - tip.x), Math.round(y - tip.y))
    g.clear()
    for (let yy = Math.round(y); yy < 276; yy++) {
      const t = (yy - y) / (276 - y)
      const w = 10 - 5 * t + Math.sin(yy * 0.2 - this.clock * 20)
      const left = Math.round(x - 6 * t * t + Math.sin(t * Math.PI) * Math.sin(this.clock * 3) * 8 - w / 2)
      g.fillStyle(tint('cha', 1.4)).fillRect(left, yy, Math.round(w), 1).fillStyle(tint('cha', 2.4)).fillRect(left + 1, yy, Math.round(w) - 2, 1).fillStyle(tint('cha', 4)).fillRect(left + 1, yy, 2, 1)
    }
    if (h > 0.97 && !this.high) {
      this.high = true
      this.fx.show('flick', x + 40, y - 6)
      play('pull', { volume: 0.4 })
    } else if (h < 0.1 && this.high) {
      this.high = false
      this.fx.spray(x - 6, 274, 'cha', 3, 12, { spread: 60, up: 90 })
    }
  }
}
