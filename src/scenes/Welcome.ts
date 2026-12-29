import Phaser from 'phaser'
import { hum, play, playMusic, playNote } from '../audio/audio'
import { BRAND } from '../brand'
import { STARTING_DECOR } from '../content/decor'
import { street } from '../game/assets'
import { session, settings } from '../game/session'
import { detectTablet, isInstalled, isPhone } from '../platform/device'
import { install, pwa } from '../platform/pwa'
import { Fx } from '../render/fx'
import { tint } from '../render/palette'
import { Person } from '../render/person'
import { Glass } from '../render/pitcher'
import { Ride } from '../render/ride'
import { Room } from '../render/room'
import { ART, spout, stand } from '../stations/kitchen'
import { Button } from '../ui/button'
import { heading, label } from '../ui/kit'
import { bandTexture, panel } from '../ui/skin'
import { Speech } from '../ui/speech'
import { fingerAt, StageScene } from './stage'

const INSTALL = {
  ipad: ['Tap the Share button in Safari.', 'Choose Add to Home Screen.', 'Keep Open as Web App switched on, then tap Add.', 'Open it from its new icon with wifi on, until it says Saved.'],
  android: ['Open the menu in Chrome, the three dots.', 'Choose Add to Home screen, then Install.', 'Open it from its new icon with wifi on, until it says Saved.'],
}

type Page = 'street' | 'room' | 'tea' | 'install'
/** The door on the street picture. */
const DOOR = { x: 402, y: 128, w: 78, h: 142 }
/** Pulls it takes before the first tea is ready. */
const PULLS = 3
const TABLE = 372

/**
 * The first few minutes of a new owner, played rather than read: get the keys and open the door, wake the shop up,
 * and pull the first tea. Then the shop gets its name.
 */
export class Welcome extends StageScene {
  private page: Page = 'street'
  private next = 'Title'
  private room: Room | null = null
  private ride: Ride | null = null
  private guide: Person | null = null
  private speech!: Speech
  private fx!: Fx
  private clock = 0
  private tea: Tea | null = null
  private marks!: Phaser.GameObjects.Graphics
  private hand!: Phaser.GameObjects.Image
  private point: { x: number; y: number; up?: number } | null = null

  constructor() {
    super('Welcome')
  }

  create({ page = 'street', next = 'Title' }: { page?: Page; next?: string }) {
    this.fresh()
    this.page = page
    this.next = next
    this.room = null
    this.ride = null
    this.guide = null
    this.tea = null
    this.point = null
    this.clock = 0
    playMusic('music-title')
    if (page === 'install') return this.installHelp()
    if (page === 'street') this.street()
    else if (page === 'room') this.wake()
    else this.firstTea()
    this.fx ??= new Fx(this, this.add.container())
    this.marks = this.add.graphics()
    this.hand = this.add.image(0, 0, 'props', 'hand-0').setOrigin(0.36, 0).setVisible(false)
    new Button(this, this.view.right - 74, this.view.top + 10, 'Skip', { font: 'small', ramp: 'wall', width: 62, height: 28, onTap: () => this.finish() })
  }

  private say(line: string) {
    return this.speech.say("P'Nok", line, { step: 3, syllable: () => this.guide?.syllable() })
  }

  // The keys --------------------------------------------------------------------------------------------------
  private street() {
    // Before opening time the whole street is still blue.
    const early = tint('blue', 3)
    const picture = this.add.image(0, 0, street()).setOrigin(0).setTint(early)
    this.ride = new Ride(this, false)
    this.fx = new Fx(this, this.add.container())
    const guide = (this.guide = new Person(this, this.view.left - 90, this.view.bottom + 14, 'pnok'))
    this.speech = new Speech(this, 72, this.view.bottom - 56)
    void (async () => {
      await this.wait(1500)
      await guide.walkTo(210)
      guide.setMood('happy')
      await this.say(`There you are! Welcome to ${BRAND.title}.`)
      await this.say('It has been waiting for somebody like you. Here, these are yours now.')
      playNote('ice', 4, 0.8)
      playNote('ice', 7, 0.8)
      this.speech.hide()
      this.point = { x: DOOR.x + DOOR.w / 2, y: DOOR.y + 84 }
      this.hintLine('Tap the door to open it.')
      const zone = this.add.zone(DOOR.x - 20, DOOR.y - 20, DOOR.w + 40, DOOR.h + 40).setOrigin(0).setInteractive().setName('door')
      zone.once('pointerdown', () => {
        this.point = null
        play('door')
        picture.clearTint()
        guide.setMood('laugh')
        this.fx.show('burst', DOOR.x + DOOR.w / 2, DOOR.y + 70, { fps: 18 })
        this.time.delayedCall(450, () => this.goTo('Welcome', { page: 'room', next: this.next }))
      })
    })()
  }

  // The lights ------------------------------------------------------------------------------------------------
  private wake() {
    const { view } = this
    const room = (this.room = new Room(this, 'morning', Object.fromEntries(STARTING_DECOR.map((id) => id.split(':') as [string, string]))))
    // The shop is dark in five upright parts, one for each arch of lights.
    const edges = [view.left, 170, 330, 440, 560, view.right]
    const dark = edges.slice(1).map((to, i) => this.add.rectangle(edges[i]!, view.top, to - edges[i]!, view.height, tint('ink', 1), 0.72).setOrigin(0))
    const guide = (this.guide = new Person(this, view.left - 80, 346, 'pnok'))
    room.people.add(guide)
    guide.leanOn(room.resting)
    this.fx = new Fx(this, this.add.container())
    this.speech = new Speech(this, 72, 366)
    void (async () => {
      await this.wait(500)
      await guide.walkTo(272)
      await this.say('A little dark, no? The switch is next to you.')
      this.speech.hide()
      this.point = { x: view.cx, y: 250 }
      this.hintLine('Tap to switch on the lights.')
      await new Promise<void>((resolve) => this.input.once('pointerdown', () => resolve()))
      this.point = null
      for (const [i, part] of dark.entries()) {
        playNote('scoop', i * 2, 0.9)
        play('place', { volume: 0.4 })
        // A tube blinks once before it stays on.
        part.setAlpha(0.2)
        await this.wait(settings.calm ? 10 : 70)
        part.setAlpha(1)
        await this.wait(settings.calm ? 10 : 60)
        part.destroy()
        await this.wait(190)
      }
      play('fanfare')
      this.fx.petals(view, 22)
      guide.setMood('laugh')
      await this.wait(500)
      await this.say('Look at her. Good morning, shop!')
      guide.setMood('happy')
      await this.say('Now the most important thing. Thai tea is not stirred. It is pulled. Try it with me.')
      this.goTo('Welcome', { page: 'tea', next: this.next })
    })()
  }

  // The first tea ---------------------------------------------------------------------------------------------
  private firstTea() {
    const { view } = this
    this.add.image(0, 0, 'bench-morning').setOrigin(0)
    const thing = (name: keyof typeof ART, x: number, y: number) => stand(this.add.image(x, y, 'props', name), name)
    ;(['thai', 'tuki'] as const).forEach((t, i) => thing(`jar-${t}`, 110 + i * 60, 322))
    thing('ice', 596, 330)
    thing('carton-milk', 540, 322)
    this.tea = new Tea(this, view.cx, () => this.fx, (count) => {
      this.point = null
      const lines = ['Nice and tall!', 'Listen to it foam.', 'Perfect!']
      void this.fx.banner(lines[count - 1]!, view.cx, view.top + 74, count === PULLS ? 'red' : 'teal', count === PULLS ? 1100 : 600)
      if (count < PULLS) return
      hint.forEach((part) => part.destroy())
      play('perfect')
      this.fx.petals(view)
      this.time.delayedCall(1500, () => this.finish(true))
    })
    this.fx = new Fx(this, this.add.container())
    this.speech = new Speech(this, 72, 366)
    this.point = { x: view.cx + 40, y: 240, up: 110 }
    const hint = this.hintLine('Hold the upper pitcher. Pull it up high, then come back down. Three times!')
  }

  /** One sentence at the bottom of the screen. */
  private hintLine(text: string) {
    const words = this.add.bitmapText(0, 0, 'big', text).setTint(tint('wall', 5))
    const width = Math.ceil(words.width) + 40
    const y = 408
    const band = this.add.image(this.view.cx, y, bandTexture(this, width, 28)).setOrigin(0.5, 0)
    words.setPosition(Math.round(this.view.cx - words.width / 2), y + 6)
    this.children.bringToTop(words)
    return [band, words]
  }

  /** On a tablet the game first asks to be installed, because the installed one keeps its own saves. Then the shop gets its name. */
  private finish(played = false) {
    void session.welcome()
    const first = this.next === 'Title' && !session.slots.some(Boolean)
    const after = first && played ? 'Names' : this.next
    if (!isInstalled() && detectTablet(navigator) !== 'computer' && first) this.goTo('Welcome', { page: 'install', next: after })
    else this.goTo(after)
  }

  private installHelp() {
    const { view } = this
    const tablet = detectTablet(navigator) === 'android' ? 'android' : 'ipad'
    this.add.image(0, 0, street()).setOrigin(0)
    this.fx = new Fx(this, this.add.container())
    const y = view.top + 60
    panel(this, view.cx, y, 400, 226, 0.5)
    heading(this, view.cx, y, isPhone() ? 'Keep the shop on your phone' : 'Keep the shop on your tablet')
    label(this, view.cx, y + 34, 'As an app it is full screen, plays without internet, and keeps your save safe.', { align: 0.5, width: 340 })
    INSTALL[tablet].forEach((step, i) => {
      label(this, view.cx - 168, y + 70 + i * 26, String(i + 1), { font: 'big', ramp: 'red', step: 1 })
      label(this, view.cx - 144, y + 75 + i * 26, step, { width: 316 })
    })
    if (pwa.canInstall) new Button(this, view.cx - 154, y + 184, 'Install', { width: 120, height: 30, onTap: () => void install() })
    new Button(this, view.cx + (pwa.canInstall ? 0 : -78), y + 184, 'Play here anyway', { width: 156, height: 30, ramp: 'wall', onTap: () => this.goTo(this.next) })
  }

  update(_time: number, delta: number) {
    const seconds = delta / 1000
    this.clock += seconds
    this.fx.update(delta)
    this.room?.update(delta)
    this.ride?.arrive(Math.min(1, this.clock / 2), this.clock)
    this.guide?.update(delta)
    this.tea?.tick(seconds)
    if (this.page === 'install') return
    // The ghost hand shows where to touch.
    const { point } = this
    this.hand.setVisible(Boolean(point))
    const g = this.marks.clear()
    if (!point) return
    const beat = this.clock % 1.2
    const lift = point.up ? (point.up * (1 - Math.cos(this.clock * 2.6))) / 2 : 0
    this.hand.setPosition(Math.round(point.x), Math.round(point.y - lift)).setFrame(point.up || beat < 0.35 ? 'hand-1' : 'hand-0')
    if (!point.up && beat < 0.6) {
      const r = 6 + beat * 26
      for (let i = 0; i < 20; i++) g.fillStyle(tint('mango', 4)).fillRect(Math.round(point.x + Math.cos((i / 20) * Math.PI * 2) * r) - 1, Math.round(point.y + Math.sin((i / 20) * Math.PI * 2) * r * 0.7) - 1, 3, 3)
    }
  }
}

/** Two pitchers and a ribbon of tea between them. The upper one follows the finger up and down. */
class Tea {
  private low: Glass
  private upper: Phaser.GameObjects.Image
  private flow: Phaser.GameObjects.Graphics
  private lift = 0
  private grip: { finger: number; lift: number } | null = null
  private tall = false
  private count = 0
  private clock = 0
  private sound: ReturnType<typeof hum> | null = null

  constructor(private scene: Welcome, private x: number, private fx: () => Fx, private done: (count: number) => void) {
    this.low = new Glass(scene, x - 10, TABLE, 'pitcher').wake()
    scene.add.existing(this.low)
    this.flow = scene.add.graphics()
    this.upper = scene.add.image(0, 0, 'props', 'steel-60').setName('pull')
    this.upper.setInteractive(new Phaser.Geom.Rectangle(-30, -30, this.upper.width + 60, this.upper.height + 60), Phaser.Geom.Rectangle.Contains)
    this.upper.on('pointerdown', (p: Phaser.Input.Pointer) => (this.grip = { finger: fingerAt(scene, p).y, lift: this.lift }))
    scene.events.once('shutdown', () => this.sound?.stop())
    this.tick(0)
  }

  tick(seconds: number) {
    this.clock += seconds
    const { scene, grip } = this
    const pointer = scene.input.activePointer
    if (grip && !pointer.isDown) this.grip = null
    const goal = this.count >= PULLS ? 0 : this.grip ? Phaser.Math.Clamp(this.grip.lift + this.grip.finger - fingerAt(scene, pointer).y, 0, 126) : 0
    this.lift += (goal - this.lift) * Math.min(1, seconds * (this.grip ? 18 : 5))
    const flows = this.lift > 5
    if (flows && !this.sound) this.sound = hum('pour')
    if (!flows && this.sound) {
      this.sound.stop()
      this.sound = null
    }
    this.sound?.rate(0.8 + this.lift / 200)
    if (this.lift > 96 && !this.tall) {
      this.tall = true
      play('pull', { volume: 0.6 })
      this.fx().show('flick', this.x + 46, 210 - this.lift)
    } else if (this.lift < 26 && this.tall) {
      this.tall = false
      this.count++
      this.low.shake(60)
      this.fx().spray(this.x, 306, 'cha', 3, 14, { spread: 60, up: 90 })
      playNote('plop', this.count * 2, 0.9)
      this.done(this.count)
    }
    this.low.fill(0.5, 'cha', 1.7 + this.count * 0.45, 0, (this.count / PULLS) * 0.8)
    this.low.tick(seconds, flows ? 0.6 : 0)
    const tip = spout('steel-60')
    const [x, y] = [this.x + 4, 246 - this.lift]
    this.upper.setPosition(Math.round(x - tip.x), Math.round(y - tip.y))
    const g = this.flow.clear()
    if (!flows) return
    const end = TABLE - this.low.fillHeight(0.5)
    // The ribbon thins as it falls and sways a little when it is long.
    for (let yy = Math.round(y); yy < end; yy++) {
      const t = (yy - y) / (end - y)
      const w = 9 - 5 * t + Math.sin(yy * 0.2 - this.clock * 20) * 0.8
      const left = Math.round(x - 14 * t + Math.sin(t * Math.PI) * Math.sin(this.clock * 3) * this.lift * 0.05 - w / 2)
      g.fillStyle(tint('cha', 1.4)).fillRect(left, yy, Math.round(w), 1).fillStyle(tint('cha', 2.6)).fillRect(left + 1, yy, Math.round(w) - 2, 1).fillStyle(tint('cha', 4)).fillRect(left + 1, yy, 2, 1)
    }
  }
}
