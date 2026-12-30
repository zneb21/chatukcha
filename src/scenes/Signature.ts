import { play, playMusic, playNote } from '../audio/audio'
import { CREATION_PRICE, create, flavoursFor, foamsFor, insidesFor, CHOICES, toDrink, type Creation } from '../core/creation'
import { isTea } from '../core/drinks'
import { idealCup } from '../core/scoring'
import { session } from '../game/session'
import { CupView } from '../render/cupView'
import { Fx } from '../render/fx'
import { lookOf, mixTone } from '../render/look'
import { BASE_NAMES, EXTRA_NAMES, FLAVOUR_NAMES, LEDGE, stand, tray } from '../stations/kitchen'
import { Button } from '../ui/button'
import { textBox } from '../ui/input'
import { heading, label, pesos } from '../ui/kit'
import { panel } from '../ui/skin'
import { StageScene } from './stage'

const FIRST = ['Midnight', 'Tuk-Tuk', 'Sunday', 'Lantern', 'Golden', 'Rainy', 'Velvet', 'Arcade', 'Lucky', 'Quiet']
const SECOND = ['Cloud', 'Parade', 'Tiger', 'Sunrise', 'Holiday', 'Secret', 'Garden', 'Encore', 'Kiss', 'Avenue']
/** Where the drink stands. */
const CUP = { x: 156, y: 396 }
const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!
const madeUp = () => `${any(FIRST)} ${any(SECOND)}`

/** The festival asks every shop for one drink. This is where the player invents theirs. */
export class Signature extends StageScene {
  private fx!: Fx
  private draft!: Creation
  private cup!: CupView
  private pantry!: Phaser.GameObjects.Container
  private notes: Phaser.GameObjects.BitmapText[] = []
  private clock = 0

  constructor() {
    super('Signature')
  }

  // Keep focused DOM inputs alive while the keyboard changes the usable screen.
  private form: { y: number }[] = []
  private lastTop = 0
  protected override layout() {
    for (const part of this.form) part.y += this.view.top - this.lastTop
    this.lastTop = this.view.top
  }

  create() {
    this.fresh()
    const { view } = this
    this.draft = session.save.creation ?? { name: madeUp(), base: 'thai', flavour: null, inside: 'pearls', foam: null, top: null }
    this.notes = []
    playMusic('music-festival')
    this.add.image(0, 0, 'bench-evening').setOrigin(0)
    this.lastTop = view.top
    const first = this.children.length
    const y = view.top + 46
    panel(this, 236, y - 14, 392, 264)
    heading(this, 432, y - 14, 'Your festival drink')
    label(this, 252, y + 28, 'Name')
    const name = textBox(this, 312, y + 20, 206, this.draft.name, 22)
    name.addEventListener('input', () => (this.draft.name = name.value.trim() || 'No Name Yet'))
    new Button(this, 526, y + 20, 'Surprise me', { font: 'small', height: 26, width: 92, ramp: 'wall', onTap: () => (name.value = this.draft.name = madeUp()) })

    const rows: [string, () => readonly (string | null)[], keyof Creation, (id: string) => string][] = [
      ['Base', () => CHOICES.base, 'base', (id) => BASE_NAMES[id as 'thai']],
      ['Flavour', () => [null, ...flavoursFor(this.draft.base)], 'flavour', (id) => FLAVOUR_NAMES[id as 'pink']],
      ['In the cup', () => [null, ...insidesFor(this.draft.base)], 'inside', (id) => EXTRA_NAMES[id as 'pearls']],
      ['Foam', () => [null, ...foamsFor(this.draft.base)], 'foam', (id) => EXTRA_NAMES[id as 'seasalt']],
      ['On top', () => [null, ...CHOICES.tops], 'top', (id) => EXTRA_NAMES[id as 'lemon']],
    ]
    const show = () => {
      rows.forEach(([, , key, named], i) => {
        const value = this.draft[key]
        const note = this.notes[i]!.setText(value ? named(value) : 'None')
        note.setX(Math.round(480 - note.width / 2))
      })
      this.pour()
    }
    rows.forEach(([title, list, key], i) => {
      const at = y + 56 + i * 32
      label(this, 252, at + 5, title, { font: 'big', ramp: 'teal', step: 1 })
      this.notes.push(label(this, 480, at + 5, '', { font: 'big' }))
      const turn = (step: number) => {
        const options = list()
        const next = options[(options.indexOf(this.draft[key]) + step + options.length) % options.length] ?? null
        this.draft = { ...this.draft, [key]: next }
        // A new base can rule out what was chosen before.
        if (key === 'base') for (const [, others, k] of rows) if (!others().includes(this.draft[k])) this.draft = { ...this.draft, [k]: null }
        playNote('scoop', i * 2 + 1, 0.8)
        show()
      }
      new Button(this, 334, at, '<', { width: 34, height: 28, ramp: 'wall', sound: null, onTap: () => turn(-1) })
      new Button(this, 584, at, '>', { width: 34, height: 28, ramp: 'wall', sound: null, onTap: () => turn(1) })
    })
    label(this, 252, y + 226, `Sells for ${pesos(CREATION_PRICE)} in the large cup`, { ramp: 'stone', step: 1 })
    this.form = this.children.list.slice(first) as (Phaser.GameObjects.GameObject & { y: number })[]
    tray({ scene: this }, this.add.container(), 'slate', CUP.x - 58, CUP.y - 26, CUP.x + 58, CUP.y + 14)
    this.pantry = this.add.container()
    this.cup = new CupView(this, CUP.x, CUP.y, 'giant', { layers: [] }).wake()
    this.fx = new Fx(this, this.add.container())
    show()
    new Button(this, 500, 410, 'Put it on the menu', { ramp: 'mango', height: 32, onTap: () => {
      session.save = create(session.save, { ...this.draft, name: name.value.trim() || madeUp() })
      void session.keep()
      name.remove()
      play('perfect')
      this.input.enabled = false
      this.fx.petals(view)
      this.fx.show('burst', CUP.x, CUP.y - 90, { fps: 12 })
      void this.fx.banner(session.save.creation!.name, view.cx, 330, 'red', 1500).then(() => this.goTo('Supplier', { tab: 'board' }))
    } }).setX(636 - 174)
  }

  /** What goes into the drink stands around it. */
  private fetch() {
    const { base, flavour, inside, foam, top } = this.draft
    const put = (frame: string, x: number, y: number) => this.pantry.add(stand(this.add.image(x, y, 'props', frame), frame))
    this.pantry.removeAll(true)
    ;[inside, foam, top].filter((e) => e !== null).forEach((extra, i) => put(`tub-${extra}`, 92 + i * 52, LEDGE))
    put(isTea(base) ? `jar-${base}` : `carton-${base}`, 86, CUP.y - 62)
    if (flavour) put(`bottle-${flavour}`, 220, CUP.y - 58)
  }

  private pour() {
    this.fetch()
    const drink = toDrink(this.draft)
    const cup = idealCup(drink, { drinkId: drink.id, size: 'L', sugar: 'signature', ice: 'regular' })
    this.cup.look = { ...lookOf({ ...cup, sealed: false }), straw: 'mango' }
    this.cup.repaint()
    this.cup.live?.jolt(1.5)
    const tone = mixTone(cup.mix!)
    this.fx.spray(CUP.x, CUP.y - 116, tone.ramp, tone.tone, 12, { spread: 50, up: 90 })
    this.tweens.killTweensOf(this.cup)
    this.cup.setY(CUP.y)
    this.tweens.add({ targets: this.cup, y: CUP.y, duration: 80, yoyo: true, ease: 'Quad.out' })
  }

  update(_time: number, delta: number) {
    this.clock += delta
    this.fx.update(delta)
    this.cup.tick(delta / 1000)
  }
}
