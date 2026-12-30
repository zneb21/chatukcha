import Phaser from 'phaser'
import { fingerAt } from '../scenes/stage'
import { hum, play, playNote } from '../audio/audio'
import type { Step } from '../core/bench'
import type { Bottom, Foam, Liquid, Size, Swirl, Top } from '../core/drinks'
import { CUPS, MARGIN, RISE } from '../render/cup'
import { CupView } from '../render/cupView'
import type { Pour } from '../render/drink'
import { stream } from '../render/fx'
import { EXTRA_TONES, lookOf, mixTone, TEA_TONES } from '../render/look'
import { tint } from '../render/palette'
import { Glass } from '../render/pitcher'
import { Button } from '../ui/button'
import { ART, carry, EXTRA_NAMES, Goal, Grounds, pourer, previewName, reach, scoopOf, shelfLabel, shelfSlot, spout, stand, steerPour, studs, swingPourer, tipFrom, tray, upperShelf, wallShelf, type Gesture, type Kitchen, type Station } from './kitchen'

const LIFT_TIME = 0.18
const CUP = { x: 350, y: 388 }
const ICE = { x: 468, y: 378 }
const TORCH = { x: 480, y: 296 }
const SEALER = { x: 568, y: 384 }
const SOURCES: Record<Liquid, { x: number; y: number }> = { lemonade: { x: 92, y: 388 }, milk: { x: 144, y: 388 }, mix: { x: 204, y: 386 } }
const ICE_NAMES = ['No ice', 'Less ice', 'Regular ice']
type Extra = Bottom | Swirl | Foam | Top

/** Station 3: the cup. Everything is added in full view, and layers stay where they were poured. */
export class BuildStation extends Phaser.GameObjects.Container implements Station {
  private sizes = new Map<Size, CupView>()
  private tubs = new Map<string, Phaser.GameObjects.Image>()
  private pages: Phaser.GameObjects.Container[] = []
  private swapShelf?: Button
  private page = 0
  /** Which page a tub is on, and the first page with things for the top. */
  private pageOf = new Map<string, number>()
  private crown = -1
  private sources = new Map<Liquid, { box: Phaser.GameObjects.Container; glass?: Glass }>()
  private cup: CupView | null = null
  private grounds: Grounds
  private pageGrounds = new Map<Phaser.GameObjects.Container, Grounds>()
  private warmth: Phaser.GameObjects.Rectangle
  private steam = 0
  private cupSpot: Phaser.GameObjects.Graphics
  /** Behind the cup, for the moment it is finished. */
  private halo: Phaser.GameObjects.Container
  private flow: Phaser.GameObjects.Graphics
  private lines: Phaser.GameObjects.Graphics
  private torch: Phaser.GameObjects.Image | null = null
  private sealer: Phaser.GameObjects.Image
  private iceNote: Phaser.GameObjects.BitmapText
  private serveButton: Button
  private tubNote: Phaser.GameObjects.BitmapText
  private pouring: {
    liquid: Liquid
    tone: ReturnType<typeof mixTone>
    sound?: ReturnType<typeof hum>
    flying: Phaser.GameObjects.Container
    tip: typeof CUP
    origin: typeof CUP
    from: typeof CUP
    target: typeof CUP
    landing: number
    time: number
    started: boolean
  } | null = null
  private generation = 0
  private finishReturn?: () => void
  private goal!: Goal
  private mat!: Goal
  private piping: { kind: Foam; tub: Phaser.GameObjects.Image; home: { x: number; y: number }; sound: ReturnType<typeof hum> } | null = null
  private toolUsed = false
  private tool: { kind: 'swirl'; swirl: Swirl; image: Phaser.GameObjects.Image } | { kind: 'torch'; image: Phaser.GameObjects.Image } | null = null
  private flame: Phaser.GameObjects.Sprite | null = null
  private roar: ReturnType<typeof hum> | null = null
  private rub: { x: number; y: number } | null = null
  private clock = 0
  private dirty = false
  private wasHot = false
  private busy = false
  get canAssist() {
    return this.kitchen.gear.helperSeals && !this.busy && !this.pouring && !this.piping && !this.flame && !this.rub
  }

  assist() {
    if (!this.canAssist) return
    this.say('Mika sealed it!')
    this.seal()
  }

  get locked() {
    return this.busy
  }
  private quiet: Phaser.Time.TimerEvent | null = null

  constructor(private kitchen: Kitchen) {
    const { scene, stock } = kitchen
    super(scene, 0, 0)
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.add(o), o)

    if (!stock.bottoms.length && !stock.swirls.length && !stock.foams.length && !stock.tops.length) wallShelf(kitchen, this, ['cup', 'cup', 'cup', 'cup', 'tin'], 250)
    const free = () => !this.busy
    this.goal = new Goal(scene, this, () => ({ x: CUP.x, y: this.rim, half: CUPS[kitchen.bench.cup.size ?? 'R'].top / 2, foot: CUP.y + 4 }))
    const { goal } = this
    const lifted = () => this.dropTool()
    const scoop = (extra: Extra) => () => scoopOf(kitchen, this, EXTRA_TONES[extra].ramp, EXTRA_TONES[extra].tone)
    /** Tubs sit in containers that swap, so each page keeps its own shadows. */
    const grounds = (box: Phaser.GameObjects.Container) => {
      const known = this.pageGrounds.get(box) ?? new Grounds(scene, box)
      this.pageGrounds.set(box, known)
      return known
    }
    // One shelf for ingredients in the cup and one for finishing the drink.
    const groups = [
      { list: [...stock.swirls, ...stock.bottoms], kind: 0 },
      { list: [...stock.foams, ...stock.tops], kind: 1 },
    ].filter((g) => g.list.length)
    if (groups.length)
      groups.forEach(({ list, kind }, page) => {
        const box = add(scene.add.container())
        if (list.length > 4) upperShelf(kitchen, box, 236, 320)
        list.forEach((extra, i) => {
          const { x, y, width } = shelfSlot(i, list.length, 352)
          // The shell uses the same tub shape as brown sugar.
          const tub = stand(scene.add.image(x, y, 'props', `tub-${extra}`), extra === 'shell' ? 'tub-brown' : `tub-${extra}`)
          if (list.length > 10) tub.setScale(0.9)
          box.add(tub)
          if (list.length > 4) previewName(tub, () => this.say(EXTRA_NAMES[extra]))
          else shelfLabel(box, tub, EXTRA_NAMES[extra], width)
          grounds(box).under(tub, 40, 0, { depth: 14, box: true })
          this.tubs.set(`${kind}:${extra}`, tub)
          this.pageOf.set(`${kind}:${extra}`, page)
          if (kind === 0 && (stock.swirls as Extra[]).includes(extra)) reach(tub, { down: () => this.pickSwirl(extra as Swirl) }, 0)
          else if (kind === 0) carry(kitchen, tub, tub, { free, goal, lifted, taken: scoop(extra), drop: (at) => this.dropBottom(extra as Bottom, tub, at) }, 0)
          else if ((stock.foams as Extra[]).includes(extra)) carry(kitchen, tub, tub, { free, goal, tip: { x: -22, y: -2 }, lifted, pour: { start: () => (this.startFoam(extra as Foam, tub), this.piping !== null), stop: () => this.stopFoam(true), flows: () => this.piping !== null, follow: ({ x, y }) => tub.setPosition(x + 22, y + 2) } }, 0)
          else carry(kitchen, tub, tub, { free, goal, lifted, taken: scoop(extra), drop: (at) => this.sprinkle(extra as Top, tub, at) }, 0)
        })
        this.pages.push(box)
      })
    this.crown = groups.findIndex((g) => g.kind === 1)
    if (groups.length > 1) {
      this.swapShelf = add(new Button(scene, 452, 205, 'Toppings', {
        font: 'small', width: 86, height: 24, ramp: 'wall', onTap: () => this.showPage(1 - this.page),
      }))
    }
    this.tubNote = add(scene.add.bitmapText(343, 215, 'small', '').setName('ingredient-name').setOrigin(0.5).setTint(tint('ink', 1)))

    this.grounds = new Grounds(scene, this)
    tray(kitchen, this, 'stone', 62, 252, 264, 408)
    tray(kitchen, this, 'slate', 288, 344, 414, 408)
    tray(kitchen, this, 'stone', 426, 252, 644, 408)

    this.mat = new Goal(scene, this, () => ({ x: CUP.x, y: CUP.y - 30, half: 30, foot: CUP.y + 26 }), 60)
    stock.sizes.forEach((size, i) => {
      const view = new CupView(scene, 94 + i * 48, 292, `small${size}`, { layers: [] })
      add(view)
      this.grounds.under(view, 18)
      carry(kitchen, view, view, { free, goal: this.mat, tip: { x: 0, y: -14 }, drop: () => this.choose(size) }, 4)
      add(scene.add.bitmapText(view.x, 300, 'small', { R: 'Regular', L: 'Large', T: 'Titan' }[size]).setOrigin(0.5, 0).setTint(tint('ink', 1)))
      this.sizes.set(size, view)
    })

    const pourOf = (liquid: Liquid) => ({
      free, goal, lifted,
      tip: liquid === 'mix' ? tipFrom('pitcher', 'pitcher-60') : tipFrom(`carton-${liquid}`, `carton-${liquid}-60`),
      pour: { start: (at?: typeof CUP) => (this.startPour(liquid, at), this.pouring !== null), stop: () => this.stopPour(true), flows: () => this.pouring !== null, follow: (_: typeof CUP, at: typeof CUP) => this.aim(at) },
    })
    for (const liquid of ['lemonade', 'milk', 'mix'] as const) {
      if (liquid !== 'mix' && !stock.liquids.includes(liquid)) continue
      const { x, y } = SOURCES[liquid]
      const box = add(scene.add.container(x, y))
      if (liquid === 'mix') {
        const glass = new Glass(scene, 0, 0, 'pitcher')
        box.add(glass)
        carry(kitchen, glass.glass, box, pourOf('mix'), 6)
        this.sources.set('mix', { box, glass })
      } else {
        const carton = stand(scene.add.image(0, 0, 'props', `carton-${liquid}`), `carton-${liquid}`)
        carry(kitchen, carton, box, pourOf(liquid), 4)
        box.add(carton)
        this.sources.set(liquid, { box })
      }
      const name = { lemonade: 'Lemonade', milk: 'Milk', mix: 'Mix' }[liquid]
      add(scene.add.bitmapText(x, 395, 'small', name).setOrigin(0.5, 0).setTint(tint('ink', 1)))
      this.grounds.under(box, liquid === 'mix' ? 44 : 36, 0, { box: liquid !== 'mix' })
    }

    const bucket = add(stand(scene.add.image(ICE.x, ICE.y, 'props', 'ice'), 'ice'))
    this.grounds.under(bucket, 50)
    carry(kitchen, bucket, bucket, { free, goal, lifted, taken: () => scoopOf(kitchen, this, 'blue', 5), drop: (at) => (at && kitchen.bench.cup.ice === 2 ? this.no(bucket, 'Plenty of ice already') : this.addIce()) })
    this.iceNote = add(scene.add.bitmapText(ICE.x, ICE.y + 17, 'small', '').setOrigin(0.5, 0).setTint(tint('ink', 1)))
    if (stock.torch) {
      this.torch = add(stand(scene.add.image(TORCH.x, TORCH.y, 'props', 'torch'), 'torch'))
      this.grounds.under(this.torch, 25)
      reach(this.torch, { down: () => this.pickTorch() })
    }
    this.sealer = add(stand(scene.add.image(SEALER.x, SEALER.y, 'props', 'sealer'), 'sealer'))
    this.grounds.under(this.sealer, 90, 0, { depth: 28, dy: 6, box: true })
    reach(this.sealer, { tap: () => this.seal() })
    if (kitchen.gear.tapSeal) {
      add(new Button(scene, 524, 389, 'Quick seal', { font: 'small', width: 91, height: 24, ramp: 'teal', onTap: () => this.seal() }))
    }
    this.cupSpot = add(scene.add.graphics())
    this.halo = add(scene.add.container())
    this.warmth = add(scene.add.rectangle(0, 0, 704, 448, tint('mango', 2)).setOrigin(0).setAlpha(0))
    const tiers = kitchen.gear.tiers
    studs(this, 568, 263, tiers.sealer ?? 0)
    if (stock.torch) studs(this, 479, 302, tiers.torch ?? 0)
    studs(this, 309, 392, tiers.guide ?? 0)
    studs(this, 395, 392, tiers.ladle ?? 0)
    if (kitchen.gear.helperSeals && !groups.some((g) => g.list.length > 4)) add(scene.add.bitmapText(564, 240, 'small', 'Mika on lids').setOrigin(0.5, 0).setTint(tint('teal', 0)))
    this.flow = add(scene.add.graphics())
    this.lines = add(scene.add.graphics())
    this.serveButton = add(new Button(scene, 436, 204, 'Serve!', { ramp: 'mango', width: 84, height: 34, onTap: () => this.serve() }))
    this.serveButton.setVisible(false)
    scene.input.on('pointerup', this.release, this)
    this.showPage(0)
    this.refresh()
  }

  private release() {
    this.stopPour()
    this.stopFoam()
    this.rub = null
  }

  destroy(fromScene?: boolean) {
    this.finishReturn?.()
    this.pouring?.sound?.stop()
    this.piping?.sound.stop()
    this.roar?.stop()
    this.kitchen.scene.input.off('pointerup', this.release, this)
    super.destroy(fromScene)
  }

  private offset() {
    return this.getWorldTransformMatrix().tx
  }

  private no(target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, why = '') {
    play('tap', { pitch: 0.7 })
    if (why) this.say(why)
    if (target.getData('held')) return
    if (this.scene.tweens.isTweening(target)) return
    const x = target.x
    this.scene.tweens.add({ targets: target, x: x + 2, duration: 45, yoyo: true, repeat: 1, onComplete: () => (target.x = x) })
  }

  private say(text: string) {
    this.tubNote.setText(text)
    this.tubNote.setScale(Math.min(1, 202 / Math.max(1, this.tubNote.width)))
    this.quiet?.remove()
    this.quiet = this.scene.time.delayedCall(2200, () => this.tubNote.setText(''))
  }

  private showPage(page: number) {
    this.say('')
    this.page = page
    this.pages.forEach((p, i) => p.setVisible(i === page))
    this.swapShelf?.setText(page === this.crown ? 'Fillings' : 'Toppings')
  }

  /** The cup's inside, in station coordinates: the height of a fill level. */
  private levelY(level: number) {
    const { size } = this.kitchen.bench.cup
    return Math.round(CUP.y - 1 - level * (CUPS[size ?? 'R'].height - 7))
  }
  private get rim() {
    return CUP.y - CUPS[this.kitchen.bench.cup.size ?? 'R'].height
  }

  private choose(size: Size) {
    const { bench, fx } = this.kitchen
    if (this.busy || !bench.chooseSize(size)) return
    play('place')
    this.cup?.destroy()
    this.cup = null
    this.refresh()
    const cup = this.cup as CupView | null
    if (cup) {
      cup.setY(CUP.y - 46)
      this.scene.tweens.add({ targets: cup, y: CUP.y, duration: 150, ease: 'Quad.in', onComplete: () => fx.show('dust', CUP.x + this.offset(), CUP.y - 2, { fps: 16 }) })
    }
    this.kitchen.changed('size')
  }

  /** Pieces hop from their tub into the cup. */
  private toss(tub: Phaser.GameObjects.Image, extra: Extra, at: { x: number; y: number } | null, land: () => void) {
    const tone = EXTRA_TONES[extra]
    const to = { x: CUP.x, y: this.rim + 12 }
    const from = at ?? { x: tub.x, y: tub.y - 30 }
    const g = this.scene.add.graphics()
    this.add(g)
    const generation = this.generation
    const pieces = Array.from({ length: 9 }, () => ({ dx: (Math.random() - 0.5) * 22, late: Math.random() * 0.25, step: tone.tone + (Math.random() - 0.3) * 1.6 }))
    this.scene.tweens.addCounter({
      from: 0, to: 1.25, duration: 320,
      onUpdate: (tween) => {
        g.clear()
        for (const p of pieces) {
          const t = Phaser.Math.Clamp((tween.getValue() ?? 1) - p.late, 0, 1)
          if (t <= 0 || t >= 1) continue
          const x = from.x + (to.x - from.x) * t + p.dx * (1 - t * 0.6)
          const y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 26
          g.fillStyle(tint('ink', 1)).fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5)
          g.fillStyle(tint(tone.ramp, p.step)).fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3)
        }
      },
      onComplete: () => {
        g.destroy()
        if (this.generation === generation) land()
      },
    })
  }

  private needsCup() {
    if (this.kitchen.bench.open) return false
    if (!this.kitchen.bench.cup.size) for (const view of this.sizes.values()) this.no(view, 'Pick a cup first')
    return true
  }

  private dropBottom(kind: Bottom, tub: Phaser.GameObjects.Image, at: { x: number; y: number } | null) {
    const { bench } = this.kitchen
    this.dropTool()
    if (this.busy || this.needsCup()) return
    if (!bench.addBottom(kind)) return this.no(tub, 'That is plenty')
    this.say(EXTRA_NAMES[kind])
    playNote('scoop', 2, 0.6)
    this.toss(tub, kind, at, () => {
      for (let i = 0; i < 3; i++) this.scene.time.delayedCall(i * 55, () => playNote('plop', i * 2, 0.8))
      this.refresh()
      this.kitchen.changed('bottom')
    })
  }

  private sprinkle(top: Top, tub: Phaser.GameObjects.Image, at: { x: number; y: number } | null) {
    const { bench } = this.kitchen
    this.dropTool()
    if (this.busy || this.needsCup()) return
    if (!bench.addTop(top)) return this.no(tub)
    this.say(EXTRA_NAMES[top])
    this.toss(tub, top, at, () => {
      playNote('scoop', 4, 0.7)
      this.refresh()
      this.kitchen.changed('top')
    })
  }

  // Swirls and torch: tools that stay in the hand --------------------------------------------------------------
  private pickSwirl(swirl: Swirl) {
    this.dropTool()
    if (this.busy || this.needsCup()) return
    this.say(`${EXTRA_NAMES[swirl]}: rub it on the cup`)
    play('tap')
    const image = this.scene.add.image(CUP.x + 40, this.rim + 10, 'props', 'scoop')
    this.add(image)
    this.tool = { kind: 'swirl', swirl, image }
  }

  private pickTorch() {
    const { bench } = this.kitchen
    if (this.busy || !this.torch) return
    if (this.tool?.kind === 'torch') return this.dropTool()
    this.dropTool()
    if (!bench.cup.tops.includes('sugar')) return this.no(this.torch, 'Sugar goes on first')
    this.say('Sweep the flame over the sugar')
    this.torch.setVisible(false)
    const image = this.scene.add.image(CUP.x + 66, this.rim + 4, 'props', 'torch-25')
    this.add(image)
    this.tool = { kind: 'torch', image }
  }

  private dropTool() {
    this.tool?.image.destroy()
    this.tool = null
    this.rub = null
    this.toolUsed = false
    this.torch?.setVisible(true)
    this.flame?.destroy()
    this.flame = null
    this.roar?.stop()
    this.roar = null
  }

  private useTool(seconds: number) {
    const { bench, fx, scene } = this.kitchen
    const p = scene.input.activePointer
    const { x, y } = fingerAt(this.kitchen.scene, p)
    const at = { x: x - this.offset(), y }
    const width = this.tool?.kind === 'torch' ? this.kitchen.gear.torchWidth : 1
    const near = p.isDown && Math.abs(at.x - CUP.x) < 62 * width && at.y > this.rim - 60 && at.y < CUP.y + 16
    if (this.tool?.kind === 'swirl') {
      const { swirl, image } = this.tool
      if (p.isDown) image.setPosition(Math.round(at.x + 14), Math.round(at.y))
      if (!near) return (this.rub = null)
      if (this.rub) {
        const distance = Math.hypot(at.x - this.rub.x, at.y - this.rub.y)
        if (distance === 0) return
        if (!this.toolUsed) bench.startStroke()
        this.toolUsed = true
        const before = bench.cup.swirl?.amount ?? 0
        bench.swirl(swirl, (distance / 330) * this.kitchen.gear.swirlSpeed)
        const now = bench.cup.swirl?.amount ?? 0
        if (Math.floor(now * 6) > Math.floor(before * 6)) {
          playNote('smear', Math.floor(now * 6) % 5)
          fx.spray(at.x + this.offset(), at.y, EXTRA_TONES[swirl].ramp, EXTRA_TONES[swirl].tone, 3, { spread: 20, up: 20 })
        }
        if (now >= 0.98 && before < 0.98) {
          fx.show('flick', CUP.x + this.offset(), this.rim + 20)
          this.dropTool()
          this.kitchen.changed('swirl')
        } else if (now !== before) this.dirty = true
      }
      this.rub = at
      return
    }
    if (this.tool?.kind !== 'torch') return
    const before = bench.cup.torch
    if (near) {
      // The flame starts at the nozzle and licks over the sugar.
      const art = ART['torch-25']!
      const nozzle = { x: Math.round(Phaser.Math.Clamp(at.x, CUP.x - 20, CUP.x + 26) + 22), y: this.rim - 12 }
      this.tool.image.setPosition(nozzle.x + art.w / 2 - art.tip![0]!, nozzle.y + art.h / 2 - art.tip![1]!)
      this.roar ??= hum('torch')
      this.flame ??= fx.show('flame', 0, 0, { loop: true, parent: this, flip: false })
      this.flame.setScale(width, 1).setPosition(nozzle.x - 22, nozzle.y + 7)
      const moving = this.rub ? Math.abs(at.x - this.rub.x) > 0.4 : false
      if (!this.toolUsed) bench.startStroke()
      this.toolUsed = true
      bench.torch(seconds * (moving ? 0.34 : 0.62) / (before >= 0.85 ? width * width : 1))
      this.rub = at
      this.dirty = true
      if (Math.random() < 0.45) fx.spray(this.flame.x + this.offset(), this.rim, 'mango', 3, 1, { spread: 34, up: 90, size: Math.random() < 0.3 ? 2 : 1, gravity: 40 })
      if ((this.steam -= seconds) < 0) {
        this.steam = 0.3
        fx.show('steam', this.flame.x + this.offset() + (Math.random() - 0.5) * 20, this.rim - 26, { fps: 11 })
      }
      if (before < 0.9 && bench.cup.torch >= 0.9) {
        play('ready')
        fx.show('flick', CUP.x + this.offset(), this.rim - 8)
        this.kitchen.changed('torch')
      }
      if (before < 1.05 && bench.cup.torch >= 1.05) this.say('Careful, it is burning!')
    } else {
      if (p.isDown) this.tool.image.setPosition(Math.round(at.x + 14), Math.round(at.y))
      this.flame?.destroy()
      this.flame = null
      this.roar?.stop()
      this.roar = null
      this.rub = null
    }
  }

  // Pouring ---------------------------------------------------------------------------------------------------
  private startPour(liquid: Liquid, at?: typeof CUP) {
    const { bench, scene } = this.kitchen
    this.dropTool()
    if (this.busy) return
    if (this.pouring) return
    const { box } = this.sources.get(liquid)!
    if (this.needsCup()) return
    if (liquid === 'mix' && !bench.mixed) {
      this.no(box)
      return this.kitchen.go('mix')
    }
    if (bench.level >= 1) return this.no(box, 'The cup is full')
    this.finishReturn?.()
    const frame = liquid === 'mix' ? 'pitcher-60' : (`carton-${liquid}-60` as const)
    const tip = spout(frame)
    const tone = liquid === 'mix' ? mixTone(bench.mix) : TEA_TONES[liquid].plain
    const flying = pourer(scene, frame, tone)
    this.add(flying)
    box.setVisible(false)
    const origin = at ?? this.upright(liquid)
    const from = { x: CUP.x, y: this.rim - 50 }
    this.pouring = { liquid, tone, flying, tip, origin, from, target: { ...from }, landing: CUP.x, time: 0, started: false }
    if (at) this.aim(at)
    if (this.cup?.live) this.cup.live.streamTone = tone
    swingPourer(flying, origin, tip, from, 0)
  }

  private upright(liquid: Liquid) {
    const { x, y } = SOURCES[liquid]
    return { x, y: y - (liquid === 'mix' ? 32 : 26) }
  }

  private aim(at: typeof CUP) {
    if (!this.pouring) return
    const { target } = this.pouring
    target.x = Phaser.Math.Clamp(at.x, CUP.x - 18, CUP.x + 18)
    target.y = Phaser.Math.Clamp(at.y - 28, this.rim - 78, this.rim - 24)
  }

  private stopPour(force = false) {
    if (!this.pouring || (this.kitchen.tapToPour && !force)) return
    const { liquid, sound, flying, tip, from, time, origin } = this.pouring
    this.pouring = null
    sound?.stop()
    this.flow.clear()
    const { box } = this.sources.get(liquid)!
    const done = () => {
      flying.destroy()
      box.setVisible(true)
      this.finishReturn = undefined
    }
    // Leaving the opening returns control directly to the hand.
    if (box.getData('held') && this.scene.input.activePointer.isDown) done()
    else {
      const lifted = Phaser.Math.Easing.Sine.InOut(Math.min(1, time / LIFT_TIME))
      const home = this.upright(liquid)
      const back = this.scene.tweens.addCounter({
        from: 1, to: 0, duration: 180, ease: 'Sine.inOut',
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0
          const start = { x: Phaser.Math.Linear(home.x, origin.x, t), y: Phaser.Math.Linear(home.y, origin.y, t) }
          swingPourer(flying, start, tip, from, lifted * t)
        },
        onComplete: done,
      })
      this.finishReturn = () => { back.stop(); done() }
    }
    this.dirty = true
    this.kitchen.changed(time > LIFT_TIME ? 'pour' : undefined)
    if (this.kitchen.bench.level > 0.75 && this.crown >= 0 && this.page < this.crown) this.showPage(this.crown)
  }

  private startFoam(kind: Foam, tub: Phaser.GameObjects.Image) {
    this.dropTool()
    if (this.piping) return
    if (this.busy || this.needsCup()) return
    if (this.kitchen.bench.level < 0.3) return this.no(tub, 'Pour the drink first')
    this.say(EXTRA_NAMES[kind])
    this.kitchen.bench.startStroke()
    const sound = hum('pour', 0.4)
    sound.rate(0.55)
    this.piping = { kind, tub, home: { x: tub.x, y: tub.y }, sound }
    tub.setPosition(CUP.x + 26, this.rim - 22)
  }

  private stopFoam(force = false) {
    if (!this.piping || (this.kitchen.tapToPour && !force)) return
    const { tub, home, sound } = this.piping
    this.piping = null
    sound.stop()
    if (!tub.getData('held')) tub.setPosition(home.x, home.y)
    this.flow.clear()
    this.dirty = true
    this.kitchen.changed('foam')
  }

  private addIce() {
    const { bench, fx } = this.kitchen
    this.dropTool()
    if (this.busy || this.needsCup()) return
    const level = (bench.cup.ice + 1) % 3
    bench.setIce(level)
    if (level) {
      play('ice')
      fx.spray(CUP.x + this.offset(), this.rim + 2, 'blue', 4, 6, { spread: 40, up: 70 })
      if (this.cup) this.scene.tweens.add({ targets: this.cup, y: CUP.y + 1, duration: 50, yoyo: true })
    } else play('slide', { volume: 0.5 })
    this.refresh()
    this.kitchen.changed('ice')
  }

  /** The cup glides under the press, gets its lid and comes back ready to serve. */
  private seal() {
    const { bench, fx, scene } = this.kitchen
    this.dropTool()
    if (this.busy) return
    if (!bench.seal()) return this.no(this.sealer, bench.cup.size ? 'The cup is empty' : 'Pick a cup first')
    this.busy = true
    this.lines.clear()
    if (this.kitchen.gear.tapSeal) {
      play('seal')
      this.sealer.setFrame('sealer-down')
      this.refresh()
      scene.time.delayedCall(150, () => {
        this.sealer.setFrame('sealer')
        this.busy = false
        this.kitchen.changed('seal')
      })
      return
    }
    const size = bench.cup.size!
    const small = new CupView(scene, CUP.x + 60, CUP.y, `small${size}`, lookOf({ ...bench.cup, sealed: false }))
    this.add(small)
    this.cup?.setVisible(false)
    play('slide')
    const { plate: spot, foot } = ART.sealer!
    const plate = SEALER.x + spot![0]! - foot[0]!
    const deck = SEALER.y + spot![1]! - foot[1]!
    scene.tweens.chain({
      targets: small,
      tweens: [
        { x: plate, y: deck, duration: 200, ease: 'Quad.inOut' },
        { x: plate, duration: 90, onComplete: () => {
          this.sealer.setFrame('sealer-down')
          play('seal')
          fx.freeze(60)
          small.look = lookOf(bench.cup)
          small.repaint()
          fx.show('dust', plate + this.offset(), deck, { fps: 16 })
          fx.show('steam', plate + this.offset() - 16, SEALER.y - 70, { fps: 14 })
          fx.show('steam', plate + this.offset() + 16, SEALER.y - 76, { fps: 12 })
        } },
        { x: plate, duration: 190, onComplete: () => this.sealer.setFrame('sealer') },
        { x: CUP.x + 60, y: CUP.y, duration: 190, ease: 'Quad.inOut' },
      ],
      onComplete: () => {
        small.destroy()
        this.busy = false
        this.cup?.setVisible(true)
        this.refresh()
        fx.show('burst', CUP.x, CUP.y - 44, { fps: 15, parent: this.halo })
        fx.show('flick', CUP.x + this.offset(), this.rim, { fps: 13 })
        const color = mixTone(bench.mix)
        fx.spray(CUP.x + this.offset(), this.rim, color.ramp, color.tone, 14, { spread: 90, up: 150 })
        if (this.cup) scene.tweens.add({ targets: this.cup, y: CUP.y - 7, duration: 90, ease: 'Quad.out', yoyo: true })
        playNote('scoop', 7, 0.8)
        this.kitchen.changed('seal')
      },
    })
  }

  private serve() {
    if (this.busy || !this.kitchen.bench.cup.sealed || !this.cup) return
    this.busy = true
    play('slide')
    this.serveButton.setVisible(false)
    this.scene.tweens.add({ targets: this.cup, y: -20, duration: 260, ease: 'Quad.in', onComplete: () => this.kitchen.serve() })
  }

  /** Clears the bench for a new cup. */
  reset(keepPage = false) {
    this.generation++
    this.stopPour(true)
    this.finishReturn?.()
    this.stopFoam(true)
    this.busy = false
    this.dropTool()
    if (this.cup) this.scene.tweens.killTweensOf(this.cup)
    this.cup?.destroy()
    this.cup = null
    this.showPage(keepPage ? this.page : 0)
    this.refresh()
  }

  refresh() {
    const { bench } = this.kitchen
    const { cup } = bench
    if (this.cup && this.cup.shape !== cup.size) {
      this.cup.destroy()
      this.cup = null
    }
    if (cup.size && !this.cup) {
      this.cup = new CupView(this.scene, CUP.x, CUP.y, cup.size, lookOf(cup)).wake()
      this.addAt(this.cup, this.getIndex(this.flow))
    }
    if (this.cup) {
      this.cup.look = lookOf(cup)
      this.cup.repaint()
    }
    const mix = this.sources.get('mix')
    if (mix?.glass) {
      const tone = bench.mixed ? mixTone(bench.mix) : TEA_TONES.thai.plain
      const left = 1 - cup.pours.filter((p) => p.liquid === 'mix').reduce((s, p) => s + p.amount, 0)
      mix.glass.fill(bench.mixed ? Math.max(0.06, left * 0.75) : 0, tone.ramp, tone.tone, 0, bench.mix.quality * 0.6)
    }
    this.iceNote.setText(ICE_NAMES[cup.ice] ?? '')
    this.serveButton.setVisible(cup.sealed && !this.busy)
    this.cupSpot.clear()
    if (!cup.size) for (let i = 0; i < 24; i++) this.cupSpot.fillStyle(tint('wall', 5)).fillRect(Math.round(CUP.x + Math.cos((i / 24) * Math.PI * 2) * 24) - 1, Math.round(CUP.y + Math.sin((i / 24) * Math.PI * 2) * 11), 2, 1)
    this.drawLines()
  }

  /** Follow the curve of the glass. A pinned recipe can have several fill targets. */
  private drawLines() {
    const g = this.lines.clear()
    const { bench, pinned } = this.kitchen
    if (!bench.cup.size || bench.cup.sealed) return
    let level = 0
    const marks = (pinned?.recipe.pours ?? [{ amount: 0.92 }]).map((p) => (level += p.amount))
    const half = (y: number) => {
      const shape = CUPS[bench.cup.size!]
      const t = (y - (CUP.y - shape.height)) / shape.height
      return Math.round((shape.top + (shape.bottom - shape.top) * t) / 2)
    }
    marks.forEach((mark, i) => {
      if (bench.level > mark - 0.02) return
      const y = this.levelY(mark)
      const w = half(y)
      const glowing = this.kitchen.gear.guideGlow && mark - bench.level < 0.15
      const color = glowing ? tint('mango', 4) : i === marks.length - 1 ? tint('red', 1.6) : tint('teal', 2)
      // The dashes sit on the front of the glass, with a faint far edge and open gaps.
      // Only the side ticks glow, so there is never a solid stripe through the tea.
      const radius = w - 1
      for (let i = 0; i < 12; i++) {
        const angle = Math.PI * (i + 0.5) / 12
        for (let j = -1; j <= 1; j++) {
          const a = angle + j * 0.045
          const x = CUP.x + Math.round(radius * Math.cos(a))
          const dy = Math.round(radius * RISE * Math.sin(a))
          g.fillStyle(tint('wall', 5), 0.85).fillRect(x, y + dy + 1, 1, 1)
          g.fillStyle(glowing ? tint('ink', 1) : color, 0.94).fillRect(x, y + dy, 1, 1)
          if (j !== 0) g.fillStyle(color, 0.35).fillRect(x, y - dy, 1, 1)
        }
      }
      for (const side of [-1, 1]) {
        const x = CUP.x + side * (w + 5)
        if (glowing) g.fillStyle(tint('mango', 2), 0.5).fillRect(x - 3, y - 3, 7, 7)
        g.fillStyle(tint('ink', 1)).fillRect(x - 3, y - 1, 7, 3)
        g.fillStyle(color).fillRect(x - 2, y, 5, 1)
      }
    })
    const foam = pinned?.recipe.foam
    if (foam && bench.level > 0.6 && (bench.cup.foam?.amount ?? 0) < 0.76) g.fillStyle(tint('berry', 2)).fillTriangle(CUP.x + 31, this.rim - 2, CUP.x + 37, this.rim - 6, CUP.x + 37, this.rim + 2)
  }

  tick(seconds: number) {
    this.clock += seconds
    const { bench } = this.kitchen
    if (this.tool) this.useTool(seconds)
    if (this.pouring) this.tickPour(this.pouring, seconds)
    if (this.piping) {
      const tone = EXTRA_TONES[this.piping.kind]
      bench.addFoam(this.piping.kind, seconds * 0.55)
      this.flow.clear()
      stream(this.flow, this.piping.tub.x - 22, this.piping.tub.y - 2, this.rim - (bench.cup.foam?.amount ?? 0) * 6, tone.ramp, tone.tone, 8, this.clock * 0.3)
      this.dirty = true
    }
    this.goal.tick(seconds)
    this.mat.tick(seconds)
    this.grounds.tick()
    for (const g of this.pageGrounds.values()) g.tick()
    // The whole bench warms a little while the flame is on, and cools when it leaves.
    const warm = this.flame ? 0.13 : 0
    this.warmth.setAlpha(Math.abs(this.warmth.alpha - warm) < 0.01 ? warm : this.warmth.alpha + (warm - this.warmth.alpha) * Math.min(1, seconds * 7))
    if (Boolean(this.flame) !== this.wasHot) {
      this.wasHot = Boolean(this.flame)
      this.dirty = true
    }
    if (this.dirty && this.cup) {
      this.dirty = false
      this.cup.look = { ...lookOf(bench.cup), hot: this.wasHot }
      this.cup.repaint()
      this.drawLines()
    }
    this.cup?.tick(seconds, this.falling())
  }

  private tickPour(pour: NonNullable<BuildStation['pouring']>, seconds: number) {
    const { liquid, tone, from, tip, flying, origin, target } = pour
    const { bench, fx, gear, pinned } = this.kitchen
    pour.time += seconds
    pour.landing = steerPour(from, target, pour.landing, seconds)
    const lift = Phaser.Math.Easing.Sine.InOut(Math.min(1, pour.time / LIFT_TIME))
    swingPourer(flying, origin, tip, from, lift)
    const elapsed = pour.time - LIFT_TIME
    if (elapsed <= 0) return
    pour.sound ??= hum('pour')
    // The first drops should reach the drink before the fill level or Undo history changes.
    if (this.cup?.live?.landed || elapsed > 0.3) {
      if (!pour.started) {
        bench.startStroke()
        pour.started = true
      }
      const line = pinned?.recipe.pours.reduce((sum, p) => sum >= bench.level + 0.001 ? sum : sum + p.amount, 0) ?? 0.92
      const slow = gear.guideSlow && Math.abs(bench.level - line) < 0.12
      if (!bench.pour(liquid, seconds * (slow ? 0.16 : 0.4))) {
        play('spill')
        fx.spray(CUP.x + this.offset(), this.rim + 4, tone.ramp, tone.tone, 22, { spread: 90, up: 60 })
        return this.stopPour(true)
      }
      this.dirty = true
    }
    pour.sound.rate(0.75 + bench.level * 0.75)
    this.flow.clear()
    // The cup simulation continues the stream below the top of its texture.
    const top = this.rim - MARGIN.top + 6
    if (from.y < top) stream(this.flow, from.x, from.y, top, tone.ramp, tone.tone, 7 * Math.min(1, elapsed * 12), this.clock, pour.landing)
  }

  private falling(): Pour | null {
    if (!this.pouring || this.pouring.time <= LIFT_TIME) return null
    const { from, landing } = this.pouring
    const top = this.rim - MARGIN.top + 6
    return { x: (from.y < top ? landing : from.x) - CUP.x, y: CUP.y - 1 - Math.max(from.y, top), width: 7, milk: false }
  }

  gesture(step: Step): Gesture {
    if (this.busy) return { kind: 'wait' }
    const tub = (kind: number, extra: string) => {
      const page = this.pageOf.get(`${kind}:${extra}`)!
      if (this.page !== page && this.swapShelf) {
        const button = this.swapShelf
        return { x: button.x + 40, y: button.y + 12, turn: true }
      }
      const image = this.tubs.get(`${kind}:${extra}`)!
      return { x: image.x, y: image.y - 18, turn: false }
    }
    const into = ({ turn, ...at }: ReturnType<typeof tub>): Gesture => (turn ? { kind: 'tap', ...at } : { kind: 'drag', ...at, to: { x: CUP.x, y: this.rim } })
    switch (step.do) {
      case 'size': {
        const view = this.sizes.get(step.target)!
        return { kind: 'tap', x: view.x, y: view.y - 18 }
      }
      case 'bottom': return into(tub(0, step.target))
      case 'swirl': return this.tool?.kind === 'swirl' && this.tool.swirl === step.target ? { kind: 'rub', x: CUP.x, y: CUP.y - 36, size: 24 } : { kind: 'tap', ...tub(0, step.target) }
      case 'pour': {
        const { x, y } = SOURCES[step.target]
        return { kind: 'hold', x: x - 2, y: y - 28, to: { x: CUP.x, y: this.rim - 20 } }
      }
      case 'ice': return { kind: 'drag', x: ICE.x, y: ICE.y - 22, to: { x: CUP.x, y: this.rim } }
      case 'foam': {
        const { turn, ...at } = tub(1, step.target)
        return turn ? { kind: 'tap', ...at } : { kind: 'hold', ...at, to: { x: CUP.x, y: this.rim - 20 } }
      }
      case 'top': return into(tub(1, step.target))
      case 'torch': return this.tool?.kind === 'torch' ? { kind: 'rub', x: CUP.x, y: this.rim, size: 22 } : { kind: 'tap', x: TORCH.x, y: TORCH.y - 28 }
      case 'seal': return { kind: 'tap', x: SEALER.x, y: SEALER.y - 60 }
      case 'serve': return { kind: 'tap', x: this.serveButton.x + 42, y: this.serveButton.y + 16 }
      default: return { kind: 'wait' }
    }
  }
}
