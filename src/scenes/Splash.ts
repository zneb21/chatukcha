import Phaser from 'phaser'
import { loadShop, street } from '../game/assets'
import { file } from '../game/files'
import { session } from '../game/session'
import { canFillScreen, detectTablet, fillScreen } from '../platform/device'
import { BASE, Drink, type Pour } from '../render/drink'
import { Fx } from '../render/fx'
import { cubeTexture } from '../render/ice'
import { tint } from '../render/palette'
import { Pixels } from '../render/pixels'
import { spouts } from '../render/stall.json'
import { upload } from '../render/texture'
import { Button } from '../ui/button'
import { label, versionTag } from '../ui/kit'
import { chipTexture } from '../ui/skin'
import { StageScene } from './stage'

const FONTS = ['huge', 'big', 'small']
/** The drink is iced up to the first number, has tea up to the second, and milk up to the third. Then it is stirred. */
const [ICED, TEA, MILK] = [0.2, 0.64, 0.86]
const STAGES: [[number, string], ...[number, string][]] = [[0, 'Ice first...'], [ICED, 'Pulling the tea...'], [TEA, 'A little milk...'], [MILK, 'And a stir...']]
/** The least time the show takes, in milliseconds. A tap makes the rest of it go faster once everything is here. */
const SHOW = 6400
const HURRY = 3
const CUBES = 8
/** How long a cube is in the air, in seconds. */
const FLIGHT = 0.62
/** Heights of the arm with the tea; the frames after them tip the milk jug. */
const PULLS = 10
const TIPS = spouts.length - PULLS

// Where things are in the picture of the stall.
const HER = { x: 412, y: 326 }
const GLASS = { x: 304, y: 368 }
const BUCKET = { x: 620, y: 338 }
const KETTLE = { x: 478, y: 290 }
const FILTER = { x: 126, from: 289, to: 305 }
const SUN = { x: 392, y: 131, wide: 102, tall: 88, bulbs: 30 }
const CAT = { x: 206, y: 376 }
const WORDS = 409
/** One sweep of the cat's tail. */
const TAIL = [0, 0, 1, 2, 3, 3, 2, 1]

/** Loads everything while P'Nok pulls a giant Cha Yen. The level in the glass is the real progress. */
export class Splash extends StageScene {
  private drink!: Drink
  private picture!: Pixels
  private cup!: Phaser.GameObjects.Image
  private her!: Phaser.GameObjects.Container
  private face!: Phaser.GameObjects.Image
  private hip!: Phaser.GameObjects.Image
  private arm!: Phaser.GameObjects.Image
  private cat!: Phaser.GameObjects.Image
  private cubes: { image: Phaser.GameObjects.Image; age: number; from: { x: number; y: number }; to: { x: number; z: number } }[] = []
  private thrown = 0
  private glints!: Phaser.GameObjects.Graphics
  private words!: Phaser.GameObjects.Container
  private letters: Phaser.GameObjects.BitmapText[] = []
  private finger: Phaser.GameObjects.Image | null = null
  private fx: Fx | null = null
  private said = ''
  private wobble = 0
  private due = 0
  /** What one picture of the drink costs here, in milliseconds. */
  private cost = 0
  /** Seconds since she began to pull, and since the straw went in. */
  private pulling = 0
  private stirring = 0
  private hurry = false
  private last = 0
  private shown = 0
  private target = 0
  private failed = false
  private opened = false
  private readyAt = 0
  private again?: Button

  constructor() {
    super('Splash')
  }

  preload() {
    // The text boxes use this one, so it should be ready before the first is shown.
    void document.fonts.load('20px "Shop Hand"').catch(() => {})
    // The window can change size while things load, which starts this screen again.
    if (this.textures.exists('title')) return
    for (const font of FONTS) if (!this.textures.exists(font)) this.load.image(font, file(`${font}.png`)).xml(font, file(`${font}.xml`))
    this.load.image('stall', file('stall.png'))
    this.load.atlas('title', file('title.png'), file('title.json'))
  }

  /** A new window size rebuilds the stall, but not before its pictures are here, nor on the way out. */
  protected override layout() {
    if (this.scene.settings.status === Phaser.Scenes.RUNNING && !this.opened) super.layout()
  }

  /** Phaser's own font loader shifts every letter by a pixel when it reads the same sheet twice. This may run any number of times. */
  private readFonts() {
    for (const font of FONTS) {
      if (this.cache.bitmapFont.exists(font)) continue
      const data = Phaser.GameObjects.BitmapText.ParseXMLBitmapFont(this.cache.xml.get(font), this.textures.getFrame(font))
      this.cache.bitmapFont.add(font, { data, texture: font, frame: null })
    }
  }

  create() {
    const { view } = this
    this.readFonts()
    this.fresh()
    this.fx = null
    this.finger = null
    this.opened = false
    this.shown = 0
    this.said = ''
    this.wobble = 0
    this.readyAt = 0
    this.pulling = 0
    this.stirring = 0
    this.hurry = false
    this.thrown = 0
    this.cubes = []
    this.last = performance.now()
    this.add.image(0, 0, 'stall').setOrigin(0)
    this.glints = this.add.graphics()
    // She stands behind the counter, so the counter is drawn again in front of her.
    const part = (name: string) => this.add.image(-88, -216, 'title', name).setOrigin(0)
    this.face = part('pnok-blink').setVisible(false)
    this.her = this.add.container(HER.x, HER.y, [part('pnok-body'), part('pnok-head'), this.face])
    this.add.image(0, 0, 'stall').setOrigin(0).setCrop(0, HER.y, 704, 448 - HER.y)
    this.add.image(HER.x - 88, HER.y - 216, 'title', 'pnok-arm-lean').setOrigin(0)
    this.cat = this.add.image(CAT.x - 30, CAT.y + 14, 'title', 'cat-0').setOrigin(0, 1)
    this.hip = this.add.image(HER.x - 88, HER.y - 216, 'title', 'pnok-arm-rest').setOrigin(0)
    this.arm = this.add.image(HER.x - 150, HER.y + 26, 'title', 'pull-0').setOrigin(0, 1).setVisible(false)
    this.drink = new Drink()
    this.picture = new Pixels(this.drink.width, this.drink.height)
    this.drink.paint(this.picture)
    this.cup = this.add.image(GLASS.x - this.drink.foot.x, GLASS.y - this.drink.foot.y, upload(this, 'drink', this.picture)).setOrigin(0)
    // Low screens have no room above her, but they are wide.
    const low = view.height < 385
    const logo = this.add.image(low ? view.left + 176 : view.cx, view.top + (low ? 50 : 57), 'title', 'logo')
    this.tweens.add({ targets: logo, y: { from: logo.y - 120, to: logo.y }, duration: 620, ease: 'Back.out' })
    this.words = this.add.container(view.cx, WORDS)
    this.say(STAGES[0][1])
    // Something to do while waiting: a tap shakes the glass and makes the cat blink.
    this.input.on('pointerdown', () => {
      this.wobble = 1
      this.hurry = this.target === 1
      this.drink.bump(70)
    })
    versionTag(this)
    this.fetchEverything()
  }

  /** The sign on the front of the counter. Every letter is its own, so that they can dance. */
  private say(text: string, room = 0) {
    if (text === this.said) return
    this.said = text
    this.words.removeAll(true)
    const whole = label(this, 0, 0, text, { font: 'big' })
    const wide = Math.ceil(whole.width)
    const left = -Math.round((wide + room) / 2)
    const chip = Math.max(200, wide + room + 40)
    this.words.add(this.add.image(-Math.round(chip / 2), 0, chipTexture(this, chip)).setOrigin(0))
    this.letters = [...text].map((letter, i) => {
      whole.setText(text.slice(0, i))
      return this.add.bitmapText(left + (i ? Math.round(whole.width) : 0), 4, 'big', letter).setTint(tint('white', 3))
    })
    whole.destroy()
    this.words.add(this.letters)
    return left + wide
  }

  private fetchEverything() {
    this.failed = false
    this.load.off('progress').off('loaderror').off('complete')
    // A failed file counts as progress too, so only a complete delivery may fill the cup.
    this.load.on('progress', (value: number) => (this.target = Math.min(0.96, value)))
    this.load.on('loaderror', () => (this.failed = true))
    this.load.once('complete', () => (this.failed ? this.offerRetry() : (this.target = 1)))
    if (!this.textures.exists(street())) this.load.image(street(), file(`${street()}.png`))
    loadShop(this)
    this.load.start()
  }

  private offerRetry() {
    this.words.setVisible(false)
    this.again = new Button(this, this.view.cx - 130, WORDS - 10, 'Not all of it came. Try again', {
      width: 260,
      height: 36,
      onTap: () => {
        this.again?.destroy()
        this.words.setVisible(true)
        this.fetchEverything()
      },
    })
  }

  update(time: number) {
    // Real time: Phaser shortens its own on slow devices, and they are the ones that have waited longest.
    const now = performance.now()
    const delta = Math.min(400, now - this.last)
    this.last = now
    this.wobble = Math.max(0, this.wobble - delta / 700)
    this.cup.setX(GLASS.x - this.drink.foot.x + Math.round(Math.sin(time / 38) * this.wobble * 3))
    this.fx?.update(delta)
    if (this.shown < 1) {
      // Follows the real progress, with a pace that lets everyone see the drink being made.
      this.shown = Math.min(this.target, this.shown + (delta / SHOW) * (this.hurry ? HURRY : 1))
      if (!this.failed) this.say(STAGES.findLast(([from]) => this.shown >= from)![1])
      if (this.shown >= 1) void session.start().then(() => this.ready())
    }
    // Thirty pictures a second are plenty for a drink, and twenty on a slow device.
    this.due -= delta
    if (this.due > 0) return
    const wait = this.cost > 13 ? 50 : 33
    const spent = (wait - this.due) / 1000
    this.due = wait
    const t = time / 1000
    this.glints.clear()
    this.stall(t)
    this.ice(spent)
    const pour = this.pull(t, spent)
    this.straw(spent)
    const part = (from: number, to: number) => Phaser.Math.Clamp((this.shown - from) / (to - from), 0, 1)
    // The stream needs a moment to come down, and the last of it lands after she has stopped.
    this.drink.hold(part(ICED + 0.03, TEA) * 0.72, part(TEA + 0.07, MILK) * 0.2)
    const before = performance.now()
    this.drink.step(spent, pour)
    this.drink.paint(this.picture)
    upload(this, 'drink', this.picture)
    this.cost += (performance.now() - before - this.cost) * 0.1
    const waved = this.readyAt ? t - this.readyAt : 0
    this.letters.forEach((letter, i) => letter.setY(4 + (this.readyAt && Math.sin(waved * 5 - i * 0.45) > 0.72 ? -2 : 0)))
    this.finger?.setFrame(waved % 1.1 > 0.75 ? 'hand-1' : 'hand-0').setY(waved % 1.1 > 0.75 ? 1 : -2)
  }

  /** The small life of the stall: running glints, steam, drips and the cat. */
  private stall(t: number) {
    const g = this.glints
    for (let i = 0; i < SUN.bulbs; i++) {
      const a = (i / SUN.bulbs) * Math.PI * 2
      const lit = this.readyAt ? Math.floor(t * 5) % 2 === i % 2 : (i + Math.floor(t * 7)) % 3 === 0
      const [x, y] = [Math.round(SUN.x + Math.cos(a) * SUN.wide), Math.round(SUN.y + Math.sin(a) * SUN.tall)]
      if (lit) g.fillStyle(tint('mango', 4)).fillRect(x - 3, y - 2, 7, 5).fillRect(x - 2, y - 3, 5, 7)
      g.fillStyle(tint(lit ? 'white' : 'mango', lit ? 3 : 2)).fillRect(x - 1, y - 1, 3, 3)
    }
    // Steam leaves the kettle in small puffs that grow and then break up.
    for (let i = 0; i < 6; i++) {
      const age = (t * 0.5 + i / 6) % 1
      // A puff is round, and shrinks to nothing at the end.
      const size = Math.round(Math.sin(Math.min(1, age * 1.15) * Math.PI) * 4)
      const x = Math.round(KETTLE.x + age * 14 + Math.sin(age * 8 + i) * 3)
      const y = Math.round(KETTLE.y - age * 52)
      g.fillStyle(tint(age < 0.5 ? 'white' : 'teal', age < 0.5 ? 3 : 5))
      for (let r = -size; r <= size; r++) {
        const w = Math.round(Math.sqrt(size * size - r * r))
        if (w) g.fillRect(x - w, y + r, w * 2, 1)
      }
    }
    const drop = (t * 1.3) % 1
    if (drop < 0.5) g.fillStyle(tint('cha', 2)).fillRect(FILTER.x, Math.round(FILTER.from + (FILTER.to - FILTER.from) * (drop * 2) ** 2), 2, 3)
    const nap = this.wobble > 0.5 || t % 4.3 > 4.1
    this.cat.setFrame(`cat-${nap ? 4 : TAIL[Math.floor(t * 7) % TAIL.length]}`)
  }

  /** Every cube jumps out of the bucket in turn, and the glass takes over when it reaches the rim. */
  private ice(dt: number) {
    while (this.thrown < CUBES && this.shown > 0 && this.shown >= (this.thrown / CUBES) * (ICED - 0.04)) {
      const i = this.thrown++
      const from = { x: BUCKET.x + ((i * 7) % 5) * 5 - 10, y: BUCKET.y }
      this.cubes.push({ image: this.add.image(from.x, from.y, cubeTexture(this, 0)), age: 0, from, to: { x: (((i * 3) % 5) - 2) * 8, z: (((i * 4) % 5) - 2) * 7 } })
    }
    this.cubes = this.cubes.filter((cube) => {
      cube.age += dt
      const p = cube.age / FLIGHT
      const { from, image } = cube
      const to = { x: GLASS.x + cube.to.x, y: GLASS.y - this.drink.shape.height - 4 }
      if (p >= 1) {
        this.drink.drop(cube.to.x, cube.to.z, (to.x - from.x) * 0.18, -150)
        image.destroy()
        return false
      }
      image.setTexture(cubeTexture(this, Math.floor(cube.age * 22) + from.x))
      image.setPosition(Math.round(from.x + (to.x - from.x) * p), Math.round(from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * 150))
      return true
    })
  }

  /** The show itself: the higher she pulls, the more froth, or so they say. Returns the stream, if there is one. */
  private pull(t: number, dt: number): Pour | null {
    const tea = this.shown >= ICED && this.shown < TEA
    // She puts the pitcher down and takes the jug.
    const milk = this.shown >= TEA + 0.035 && this.shown < MILK
    this.pulling = tea ? this.pulling + dt : 0
    const high = tea ? (1 - Math.cos((this.pulling * Math.PI) / 0.8)) / 2 : 0
    const tipped = Phaser.Math.Clamp(Math.min(this.shown - TEA - 0.035, MILK - this.shown) / 0.035, 0, 1)
    const at = milk ? PULLS + Math.round(tipped * (TIPS - 1)) : Math.round(high * (PULLS - 1))
    // She stands on her toes for the last bit, and breathes when she rests.
    const rise = tea ? Math.round(high * 5) : Math.sin(t * 2.2) > 0 ? 1 : 0
    const cheer = this.readyAt ? Math.round(Math.abs(Math.sin((t - this.readyAt) * 5)) * Math.max(0, 5 - (t - this.readyAt) * 3)) : 0
    const busy = tea || milk
    this.her.setY(HER.y - rise - cheer)
    this.hip.setVisible(!busy && !this.readyAt).setY(HER.y - 216 - rise)
    this.arm.setVisible(busy || this.readyAt > 0).setY(HER.y + 26 - rise - cheer)
    if (busy) this.arm.setFrame(milk ? `milk-${at - PULLS}` : `pull-${at}`)
    else if (this.readyAt) this.arm.setFrame(`wave-${Math.floor(t * 5) % 2}`)
    const face = this.readyAt ? 'laugh' : t % 3.1 > 2.97 ? 'blink' : (tea && high > 0.55) || this.shown > MILK ? 'happy' : null
    this.face.setVisible(face !== null)
    if (face) this.face.setFrame(`pnok-${face}`)
    if (!busy || (milk && tipped < 0.7) || (tea && this.pulling < 0.12)) return null
    const [sx, sy] = spouts[at]!
    return { x: HER.x + sx! - GLASS.x, y: GLASS.y - BASE - (HER.y - sy! - rise), width: milk ? 6 : 8, milk }
  }

  /** The straw comes down with a hop, goes round a few times and stays. */
  private straw(dt: number) {
    if (this.shown < MILK + 0.02) return
    this.stirring += dt
    const s = this.stirring
    const down = Math.min(1, (s / 0.26) ** 2) - (s > 0.26 && s < 0.46 ? Math.sin(((s - 0.26) / 0.2) * Math.PI) * 0.07 : 0)
    const round = s > 0.46 && s < 2.3 ? Math.sin(((s - 0.46) / 1.84) * Math.PI) : 0
    this.drink.straw = { down, x: 9 + Math.sin((s - 0.46) * 10.5) * 16 * round, z: 5 + Math.cos((s - 0.46) * 10.5) * 13 * round }
  }

  private ready() {
    document.documentElement.dataset.scene = 'ready'
    this.readyAt = this.time.now / 1000
    this.wobble = 0.6
    const end = this.say('Tap anywhere to continue', 26)!
    this.finger = this.add.image(end + 10, 4, 'props', 'hand-0').setOrigin(0)
    this.words.add(this.finger)
    this.words.setScale(1).setY(WORDS + 44)
    this.tweens.add({ targets: this.words, y: WORDS, duration: 420, ease: 'Back.out', onUpdate: () => this.words.setY(Math.round(this.words.y)) })
    this.tweens.add({ targets: this.cup, y: this.cup.y - 9, duration: 130, yoyo: true, ease: 'Quad.out' })
    this.tweens.add({ targets: this.cat, y: this.cat.y - 10, duration: 140, yoyo: true, repeat: 1, ease: 'Quad.out' })
    this.fx = new Fx(this, this.add.container())
    this.fx.petals(this.view, 34)
    this.fx.show('flick', GLASS.x, GLASS.y - 112, { fps: 13 })
    this.input.once('pointerup', () => {
      this.opened = true
      // Android's browser bars take a fifth of the height, so the first tap hides them.
      if (detectTablet(navigator) === 'android' && canFillScreen()) void fillScreen()
      this.goTo(session.welcomed ? 'Title' : 'Welcome')
    })
  }
}
