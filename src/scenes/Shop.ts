import Phaser from 'phaser'
import { heatMusic, play, playMusic, playNote, speak } from '../audio/audio'
import { chapterFor } from '../content/chapters'
import { ADDONS, drinkById } from '../content/menu'
import { REMARKS } from '../content/remarks'
import { Bench, nextStep, type Step } from '../core/bench'
import { characterById, planDay, WALK_IN_CONFUSED, WALK_IN_HAPPY, WALK_IN_HELLO, type Visit } from '../core/day'
import type { Bottom, Drink } from '../core/drinks'
import type { Order } from '../core/orders'
import { bank, equipment, patienceFor, receiveGift, sell } from '../core/progress'
import { judge, type Verdict } from '../core/scoring'
import { noTakings, session, settings, type Today } from '../game/session'
import { keepAwake } from '../platform/device'
import { Fx } from '../render/fx'
import { lookOf } from '../render/look'
import { tint } from '../render/palette'
import { atlasFor, hasLook, Person, type Mood } from '../render/person'
import { Room, type Time } from '../render/room'
import { CupView } from '../render/cupView'
import { BrewStation } from '../stations/brew'
import { BuildStation } from '../stations/build'
import { stockFor, type Gesture, type Kitchen, type Station } from '../stations/kitchen'
import { MixStation } from '../stations/mix'
import { Button } from '../ui/button'
import { GAME_LESSONS, Guide, LESSONS } from '../ui/guide'
import { buttonTexture, nicheTexture, paperTexture } from '../ui/skin'
import { Slip } from '../ui/slip'
import { Speech } from '../ui/speech'
import { ART_HEIGHT, ART_WIDTH, StageScene } from './stage'

export const COUNTER = 352
const STAND = 352
const ORDER: Step['station'][] = ['brew', 'mix', 'build']
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!

/** A whole working day: people come in, order, get a drink and react to it. */
export class Shop extends StageScene {
  private bench!: Bench
  private fx!: Fx
  private pinned: Drink | null = null
  private room!: Room
  private person: Person | null = null
  private bar!: Phaser.GameObjects.Container
  private table!: Phaser.GameObjects.Container
  private stations!: Phaser.GameObjects.Container
  private station: Record<Step['station'], Station & { reset?: () => void }> = {} as never
  private at: Step['station'] = 'brew'
  private speech!: Speech
  private choices!: Phaser.GameObjects.Container
  private slip!: Slip
  private guide!: Guide
  private tabs = new Map<Step['station'], Button>()
  private undoButton!: Button
  private portrait!: Phaser.GameObjects.Container
  private sun!: Phaser.GameObjects.Image
  private money!: Phaser.GameObjects.BitmapText
  private shownMoney = 0
  private making = false
  private patience = 1
  private patienceTotal: number | null = null
  private order: Order | null = null
  private served: (() => void) | null = null
  private sliding = false
  private company: Person[] = []
  private idle = 0
  private lastStep = ''
  private asked = 0

  constructor() {
    super('Shop')
  }

  create() {
    this.fresh()
    const { save } = session
    this.person = null
    this.company = []
    this.making = false
    this.pinned = null
    this.order = null
    this.served = null
    this.tabs.clear()
    const gear = equipment(save)
    this.bench = new Bench(gear)
    const addons = (Object.keys(ADDONS) as Bottom[]).filter((a) => ADDONS[a].day <= save.day && save.day >= 4)
    this.today = this.openDay()
    // Regulars may ask for drinks that are resting today, so the counter holds whatever is ordered as well.
    const wishes = this.today.visits.flatMap((v) => v.orders.map((o) => o.wish))
    const stock = stockFor([...new Set([...save.board, ...wishes.map((w) => w.drinkId)])].map(drinkById), [...new Set([...addons, ...wishes.flatMap((w) => (w.addon ? [w.addon] : []))])])
    this.room = new Room(this, this.timeOfDay(), save.placed, save.day)
    const chapter = chapterFor(save.day)
    playMusic(chapter.music)
    heatMusic((save.stats.streak - 1) / 5)
    keepAwake(true)

    this.buildBench()
    this.buildHud()
    this.fx = new Fx(this, this.add.container())
    this.speech = new Speech(this, 72, 366)
    this.choices = this.add.container()
    this.guide = new Guide(this, 404, this.view.top + 8)
    // Stations are made last, because they draw effects and read the stock.
    const pinned = () => this.pinned
    const kitchen: Kitchen = {
      scene: this, bench: this.bench, fx: this.fx, stock, gear,
      get pinned() {
        return pinned()
      },
      get tapToPour() {
        return settings.tapToPour
      },
      changed: this.changed, go: this.go, serve: this.serve,
    }
    ORDER.forEach((name, i) => {
      const station = new { brew: BrewStation, mix: MixStation, build: BuildStation }[name](kitchen)
      station.setX(i * ART_WIDTH)
      this.stations.add(station)
      this.station[name] = station
    })
    this.table.setVisible(false).setY(ART_HEIGHT)
    this.bar.setVisible(false)
    void this.runDay()
  }

  private today!: Today

  protected override layout() {
    // Only the pieces that hang from the edges move. A drink in progress is never touched.
    this.slip.setY(this.view.top + 10)
    this.portrait.setY(this.view.top + 10)
    this.hudTop.setPosition(this.view.left, this.view.top)
    this.pauseButton.setX(this.view.width - 36)
    this.guide.moveNote(this.view.top + 8)
  }

  private openDay(): Today {
    const slot = session.current
    if (slot.today?.day === slot.save.day) return slot.today
    const visits = planDay(slot.save)
      .filter((v) => hasLook(this, v.look))
      .map((v) => ({ look: v.look, who: v.who?.id ?? null, beat: v.beat && v.who ? v.who.story.indexOf(v.beat) : null, orders: v.orders, ...(v.company ? { company: v.company.filter((c) => hasLook(this, c)) } : {}) }))
    slot.today = { day: slot.save.day, visits, next: 0, takings: noTakings() }
    void session.keep()
    return slot.today
  }

  private timeOfDay(): Time {
    const { day } = session.save
    if (day >= 16 && day <= 23) return 'rain'
    const t = this.today.next / this.today.visits.length
    return t < 0.34 ? 'morning' : t < 0.67 ? 'noon' : 'evening'
  }

  // Building the screen ---------------------------------------------------------------------------------------
  private buildBench() {
    this.table = this.add.container()
    this.stations = this.add.container()
    const picture = this.timeOfDay() === 'evening' || this.timeOfDay() === 'rain' ? 'bench-evening' : 'bench-morning'
    for (let i = 0; i < 3; i++) this.stations.add(this.add.image(i * ART_WIDTH, 0, picture).setOrigin(0).setName('bench'))
    this.table.add(this.stations)
  }

  private hudTop!: Phaser.GameObjects.Container
  private pauseButton!: Button

  private buildHud() {
    const { save } = session
    const { view } = this
    // Day and money hang from the top edge like a small enamel sign.
    this.hudTop = this.add.container(view.left, view.top)
    const day = this.add.bitmapText(22, 18, 'small', `Day ${save.day}`).setTint(tint('ink', 1))
    const wide = Math.ceil(day.width) + 20
    const plate = this.add.image(12, 10, buttonTexture(this, wide, 26, 'mango', 'idle')).setOrigin(0)
    const till = this.add.image(wide + 17, 10, paperTexture(this, 88, 26)).setOrigin(0)
    const coin = this.add.image(wide + 31, 22, 'props', 'icon-coin')
    this.shownMoney = save.money
    this.money = this.add.bitmapText(wide + 95, 18, 'small', '').setOrigin(1, 0).setTint(tint('ink', 1))
    this.showMoney()
    this.pauseButton = new Button(this, view.width - 36, 10, '', { icon: 'icon-pause', width: 26, onTap: () => this.pause() })
    this.hudTop.add([plate, till, coin, day, this.money, this.pauseButton])

    this.bar = this.add.container(0, 0)
    this.slip = new Slip(this, 72, view.top + 10, this.bench, () => this.openBook())
    this.portrait = this.add.container(572, view.top + 10)
    this.bar.add([this.slip, this.portrait])
    const left = settings.leftHanded
    ORDER.forEach((name, i) => {
      const text = { brew: 'Brew', mix: 'Mix', build: 'Build' }[name]
      const button = new Button(this, (left ? 322 : 72) + i * 104, 414, text, { width: 100, height: 30, ramp: 'wall', onTap: () => this.go(name) })
      this.tabs.set(name, button)
      this.bar.add(button)
    })
    const tools = left ? 72 : 396
    this.bar.add(new Button(this, tools, 414, 'Recipes', { width: 100, height: 30, ramp: 'teal', icon: 'icon-book', onTap: () => this.openBook() }))
    this.undoButton = new Button(this, tools + 106, 414, 'Undo', { width: 76, height: 30, ramp: 'wall', icon: 'icon-undo', onTap: () => this.undo() })
    this.bar.add(this.undoButton)
    const bin = new Button(this, tools + 188, 414, 'Bin', { width: 56, height: 30, ramp: 'wall', onTap: () => this.throwAway() })
    this.bar.add(bin)
  }

  private showMoney() {
    this.money.setText(`₱${Math.round(this.shownMoney).toLocaleString('en-US')}`)
  }

  private setPortrait(look: string) {
    this.portrait.removeAll(true)
    const frame = this.add.image(-14, -4, nicheTexture(this, 88, 98)).setOrigin(0)
    const head = this.add.image(-58, -48, atlasFor(this, look), `${look}-head`).setOrigin(0)
    head.setCrop(48, 48, 80, 90)
    head.setInteractive(new Phaser.Geom.Rectangle(44, 44, 88, 98), Phaser.Geom.Rectangle.Contains).on('pointerdown', () => this.askAgain())
    this.sun = this.add.image(-10, 88, 'props', 'sun-8')
    this.portrait.add([frame, head, this.sun])
  }

  // The day ---------------------------------------------------------------------------------------------------
  private async runDay() {
    const { today } = this
    await this.wait(settings.calm ? 200 : 650)
    if (!session.save.lessons.includes('tour')) await this.tour()
    while (today.next < today.visits.length) {
      await this.serveVisit(today.visits[today.next]!)
      await session.keep()
      if (today.next < today.visits.length) this.room.show(this.timeOfDay())
    }
    await this.wait(300)
    play('door', { volume: 0.5 })
    this.goTo('Recap')
  }

  /**
   * Saves the money and the customer's place in the queue together, so nobody can pay twice if the app closes.
   * The last customer also moves the calendar on. The recap reads the takings before the next day starts.
   */
  private settle() {
    const { today } = this
    if (!this.settled) {
      this.settled = true
      today.next++
      if (today.next === today.visits.length) session.save = { ...session.save, day: session.save.day + 1 }
    }
    void session.keep()
  }
  private settled = false

  private async serveVisit(plan: Today['visits'][number]) {
    const who = plan.who ? (characterById(plan.who) ?? null) : null
    const beat = who && plan.beat !== null ? (who.story[plan.beat] ?? null) : null
    const visit: Visit = { look: plan.look, who, beat, orders: plan.orders }
    const voice = who?.voice ?? 1 + (plan.look.charCodeAt(plan.look.length - 1) % 6)
    const name = who?.name ?? null

    const person = new Person(this, this.view.left - 80, COUNTER, visit.look)
    this.person = person
    this.room.people.add(person)
    person.leanOn(this.room.resting)
    play('door')
    // Company stands behind, spread to both sides.
    const company = (plan.company ?? []).map((look, i) => {
      const side = i % 2 ? 1 : -1
      const friend = new Person(this, this.view.left - 120 - i * 40, COUNTER, look)
      this.room.people.addAt(friend, 0)
      void friend.walkTo(STAND + side * (62 + Math.floor(i / 2) * 58))
      return friend
    })
    await person.walkTo(STAND)
    this.company = company
    if (company.length) {
      play('fanfare')
      this.fx.petals(this.view, 16)
      await this.fx.banner('The whole table!', this.view.cx, this.view.top + 74, 'teal', 1500)
      session.save = { ...session.save, lessons: [...session.save.lessons, 'table'] }
    }
    const say = (line: string, mood: Mood = 'neutral', stay = false) => {
      person.setMood(mood)
      return this.speech.say(name, line, { step: voice, syllable: () => person.syllable() }, stay)
    }
    for (const line of beat?.before ?? (who ? [pick(who.hello)] : Math.random() < 0.6 ? [pick(WALK_IN_HELLO)] : [])) await say(line)

    let good = 0
    this.settled = false
    for (const [i, order] of visit.orders.entries()) {
      this.asked = 0
      this.order = order
      const drink = drinkById(order.wish.drinkId)
      const lead = i > 0 ? 'And one more. ' : ''
      const guest = i > 0 ? company[i - 1] : undefined
      const asking = guest ? characterById(guest.look) : undefined
      if (guest && asking) await this.speech.say(asking.name, order.text, { step: asking.voice, syllable: () => guest.syllable() }, true)
      else await say(lead + order.text, 'neutral', true)
      await this.listen(order, say)
      this.pinned = order.style === 'direct' || this.asked > 1 ? drink : null
      this.patienceTotal = patienceFor(session.save)
      this.patience = 1
      let verdict = await this.prepare(order)
      let look = { ...this.bench.cup }
      await this.present(person, look)
      if (verdict.mood === 'confused') {
        await say(who ? pick(who.confused) : pick(WALK_IN_CONFUSED), 'unsure')
        await say(pick(REMARKS[verdict.flaw ?? 'drink'].says), 'sad', true)
        play('oops')
        const again = await this.choose([['Make it again', 'mango'], ['Sorry!', 'wall']])
        if (again === 0) {
          person.clearCup()
          person.setMood('neutral')
          this.pinned = drink
          verdict = await this.prepare(order)
          look = { ...this.bench.cup }
          await this.present(person, look)
        }
      }
      await this.react(person, order, drink, verdict, say, who?.happy)
      if (verdict.mood === 'bright' || verdict.mood === 'happy') good++
      this.bench.next()
      this.resetStations()
      if (i < visit.orders.length - 1) person.clearCup()
    }
    if (who && beat) {
      if (good) for (const line of beat.after) await say(line, 'happy')
      session.save = { ...session.save, beats: { ...session.save.beats, [who.id]: (session.save.beats[who.id] ?? 0) + 1 } }
      if (beat.gift) await this.receive(beat.gift, name ?? '')
    }
    this.speech.hide()
    this.company = []
    company.forEach((c) => {
      c.setMood('happy')
      void c.walkTo(this.view.right + 90, 1).then(() => c.destroy())
    })
    await person.walkTo(this.view.right + 80, 1)
    person.destroy()
    this.person = null
  }

  /** "Ano po?" gives a clearer hint for free. Asking twice names the drink, for a slightly smaller tip. */
  private async listen(order: Order, say: (line: string, mood?: Mood, stay?: boolean) => Promise<void>) {
    this.slip.set(order)
    for (;;) {
      const options: [string, 'mango' | 'wall'][] = [['Make it!', 'mango']]
      if (this.asked < 2 && order.style !== 'direct') options.push([this.asked ? 'Say it again?' : 'Ano po?', 'wall'])
      const choice = await this.choose(options)
      if (choice === 0) break
      this.asked++
      const line = this.asked === 1 ? order.clearer : order.plain
      this.slip.set(order, line)
      await say(line, this.asked === 1 ? 'happy' : 'unsure', true)
    }
    this.speech.hide()
  }

  private askAgain() {
    if (!this.order || this.asked >= 2 || this.order.style === 'direct') return
    this.asked++
    speak(3 + this.asked)
    this.slip.set(this.order, this.asked === 1 ? this.order.clearer : this.order.plain)
    if (this.asked === 2) this.pinned = drinkById(this.order.wish.drinkId)
    this.changed()
  }

  private choose(options: [string, 'mango' | 'wall' | 'teal'][]) {
    return new Promise<number>((resolve) => {
      this.choices.removeAll(true)
      options.forEach(([text, ramp], i) => {
        const button = new Button(this, 456, 368 + i * 36, text, { ramp, width: 176, height: 32, onTap: () => {
          this.choices.removeAll(true)
          resolve(i)
        } })
        this.choices.add(button)
      })
    })
  }

  // At the bench ----------------------------------------------------------------------------------------------
  private async prepare(order: Order): Promise<Verdict> {
    this.setPortrait(this.person!.look)
    this.resetStations()
    this.slip.flip(this.pinned ? 'recipe' : 'order')
    const first = nextStep(this.bench, drinkById(order.wish.drinkId), order.wish).station
    this.at = first
    this.stations.setX(-ORDER.indexOf(first) * ART_WIDTH)
    this.table.setVisible(true)
    this.hudTop.setVisible(false)
    play('slide', { volume: 0.5 })
    await this.move({ targets: this.table, y: { from: ART_HEIGHT, to: 0 }, duration: 260, ease: 'Quad.out' })
    this.room.setVisible(false)
    this.bar.setVisible(true)
    this.making = true
    this.idle = 0
    this.lastStep = ''
    this.changed()
    await new Promise<void>((resolve) => (this.served = resolve))
    this.making = false
    this.guide.hide()
    this.bar.setVisible(false)
    this.room.setVisible(true)
    this.hudTop.setVisible(true)
    await this.move({ targets: this.table, y: ART_HEIGHT, duration: 240, ease: 'Quad.in' })
    this.table.setVisible(false)
    return this.judge(order)
  }

  private judge(order: Order): Verdict {
    // When a mood was described, any drink that fits it is right.
    return [order.wish.drinkId, ...order.also].map((id) => judge(drinkById(id), { ...order.wish, drinkId: id }, this.bench.cup)).reduce((a, b) => (b.score > a.score ? b : a))
  }

  private resetStations() {
    this.station.build.reset?.()
    this.refresh()
  }

  private refresh() {
    for (const name of ORDER) this.station[name].refresh()
    if (this.order) this.slip.refresh(this.pinned)
    this.undoButton.setEnabled(this.bench.canUndo)
    for (const [name, button] of this.tabs) button.setRamp(name === this.at ? 'mango' : 'wall')
  }

  changed = (done?: Step['do']) => {
    this.idle = 0
    if (done) this.learn(done)
    this.refresh()
  }

  private learn(step: Step['do']) {
    const { lessons } = session.save
    if (this.making && !lessons.includes(step)) session.save = { ...session.save, lessons: [...lessons, step] }
  }

  go = (station: Step['station']) => {
    if (station === this.at || !this.making) return
    this.at = station
    play('slide', { volume: 0.4 })
    this.sliding = true
    this.tweens.add({ targets: this.stations, x: -ORDER.indexOf(station) * ART_WIDTH, duration: settings.calm ? 1 : 240, ease: 'Quad.inOut', onComplete: () => (this.sliding = false) })
    this.refresh()
  }

  serve = () => {
    this.served?.()
    this.served = null
  }

  private undo() {
    this.bench.undo()
    play('slide', { volume: 0.5 })
    this.changed()
  }

  private throwAway() {
    if (this.bench.cup.sealed && !this.served) return
    play('spill')
    this.bench.bin()
    this.resetStations()
    this.changed()
  }

  private openBook() {
    this.scene.launch('Book', { pin: (id: string) => {
      this.pinned = drinkById(id)
      this.slip.flip('recipe')
      this.changed()
    }, from: 'Shop' })
    this.scene.pause()
  }

  private pause() {
    this.scene.launch('Pause', { from: 'Shop' })
    this.scene.pause()
  }

  // Reactions -------------------------------------------------------------------------------------------------
  private async present(person: Person, made: Bench['cup']) {
    const shape = `small${made.size ?? 'R'}` as const
    const look = lookOf(made)
    const cup = new CupView(this, STAND + 90, 398, shape, look)
    this.room.add(cup)
    play('slide')
    await this.move({ targets: cup, x: STAND - 8, y: 372, duration: 320, ease: 'Quad.out' })
    cup.destroy()
    play('place', { volume: 0.6 })
    person.give(shape, look)
    await this.wait(260)
    person.raise(true)
    playNote('plop', 0, 0.5)
    await this.wait(620)
    person.raise(false)
    await this.wait(180)
  }

  private async react(person: Person, order: Order, drink: Drink, verdict: Verdict, say: (line: string, mood?: Mood, stay?: boolean) => Promise<void>, happy?: readonly string[]) {
    const { fx, view } = this
    const head = { x: STAND, y: COUNTER - 120 }
    const sale = sell(session.save, drink, order.wish.size, order.wish.addon, verdict, this.patience, this.asked)
    session.save = bank(session.save, drink.id, sale, verdict)
    heatMusic((session.save.stats.streak - 1) / 5)
    const { takings } = this.today
    takings.sales += sale.price
    takings.cost += sale.cost
    takings.tips += sale.tip
    takings.served++
    if (verdict.score > takings.bestScore) Object.assign(takings, { bestScore: verdict.score, bestDrink: drink.id })
    this.settle()

    if (verdict.mood === 'bright') {
      takings.bright++
      person.setMood('wow')
      play('perfect')
      fx.impact(head.x, head.y, view, this.room, person)
      await this.wait(140)
      person.setMood('laugh')
      fx.petals(view)
      this.tweens.add({ targets: person, y: COUNTER - 7, duration: 110, ease: 'Quad.out', yoyo: true, repeat: 1 })
      const { streak } = session.save.stats
      await fx.banner(streak > 2 ? `Brightened! ${streak} in a row` : 'Brightened!', view.cx, view.top + 74, 'red', 1050)
    } else if (verdict.mood === 'happy') {
      person.setMood('happy')
      play('happy')
      fx.show('flick', head.x + 34, head.y - 20)
      fx.show('flick', head.x - 38, head.y - 6)
      await this.wait(350)
    } else {
      play('oops')
      person.setMood(verdict.mood === 'okay' ? 'unsure' : 'sad')
      await this.wait(300)
    }
    this.pay(sale.net, head)
    const mood: Mood = verdict.mood === 'bright' || verdict.mood === 'happy' ? 'happy' : 'unsure'
    await say(mood === 'happy' ? pick(happy ?? WALK_IN_HAPPY) : pick(REMARKS[verdict.flaw ?? 'drink'].says), mood)
    if (verdict.flaw && verdict.score < 90) await this.speech.say('Order slip', REMARKS[verdict.flaw].tip, { step: -20 })
    person.setMood(mood)
  }

  private pay(net: number, from: { x: number; y: number }) {
    const target = session.save.money
    if (net <= 0) {
      this.shownMoney = target
      return this.showMoney()
    }
    const coins = Math.min(9, 2 + Math.floor(net / 25))
    const start = this.shownMoney
    play('coins')
    this.fx.coins(from, { x: this.view.left + 108, y: this.view.top + 22 }, coins, (i) => {
      this.shownMoney = i === coins - 1 ? target : start + ((target - start) * (i + 1)) / coins
      this.showMoney()
    })
  }

  private async receive(gift: string, from: string) {
    session.save = receiveGift(session.save, gift)
    this.speech.hide()
    play('fanfare')
    this.room.show(this.room.time, session.save.placed)
    this.fx.petals(this.view, 16)
    await this.fx.banner(`A gift from ${from}!`, this.view.cx, this.view.top + 74, 'teal', 1700)
  }

  // P'Nok shows the shop -------------------------------------------------------------------------------------
  private async tour() {
    const guide = new Person(this, this.view.left - 80, COUNTER, 'pnok')
    this.room.people.add(guide)
    guide.leanOn(this.room.resting)
    play('door')
    await guide.walkTo(STAND)
    const spot = this.add.graphics()
    const mark = (x: number, y: number, w: number, h: number) => {
      spot.clear().fillStyle(tint('mango', 3))
      for (const [cx, sx] of [[x, 1], [x + w, -1]] as const) for (const [cy, sy] of [[y, 1], [y + h, -1]] as const) spot.fillRect(cx, cy, 14 * sx, 3 * sy).fillRect(cx, cy, 3 * sx, 14 * sy)
    }
    const blink = this.tweens.add({ targets: spot, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 })
    const say = (line: string) => this.speech.say("P'Nok", line, { step: 3, syllable: () => guide.syllable() })
    const skip = new Button(this, this.view.right - 116, this.view.top + 46, 'Skip the tour', { font: 'small', ramp: 'wall', width: 104, onTap: () => (skipped = true) })
    let skipped = false
    const stops: [string, (() => void | Promise<void>)?][] = [
      ["Sawasdee ka. I am P'Nok. I will show you around. It is a small shop, so this is quick."],
      ['This is your counter. People stop here and tell you what they want.', () => mark(this.view.left + 14, 344, this.view.width - 28, 92)],
      ['Behind you is the workbench. First you brew the tea.', async () => {
        spot.clear()
        this.table.setVisible(true)
        this.stations.setX(0)
        await this.move({ targets: this.table, y: { from: ART_HEIGHT, to: ART_HEIGHT - 420 }, duration: 300, ease: 'Quad.out' })
      }],
      ['Then you mix it. Ours is pulled, high in the air. That is the good part.', () => void this.tweens.add({ targets: this.stations, x: -ART_WIDTH, duration: 300, ease: 'Quad.inOut' })],
      ['And here you build the cup, layer by layer.', () => void this.tweens.add({ targets: this.stations, x: -2 * ART_WIDTH, duration: 300, ease: 'Quad.inOut' })],
      ['After closing, the supplier sells new recipes and better tools. The rest of this room is yours to fill.', async () => {
        await this.move({ targets: this.table, y: ART_HEIGHT, duration: 260, ease: 'Quad.in' })
        this.table.setVisible(false)
        mark(230, 96, 330, 236)
      }],
      ['Enough talking. Let me see you make one.', () => void spot.clear()],
    ]
    for (const [line, act] of stops) {
      if (skipped) break
      await act?.()
      await say(line)
    }
    skip.destroy()
    blink.remove()
    spot.destroy()
    this.table.setVisible(false).setY(ART_HEIGHT)
    session.save = { ...session.save, lessons: [...session.save.lessons, 'tour'] }
    void session.keep()
    this.speech.hide()
    guide.destroy()
  }

  // Every frame -----------------------------------------------------------------------------------------------
  /** The gesture that would move the current order forward, for the ghost hand and for automatic play-testing. */
  hint(): { step: Step; gesture: Gesture } | null {
    if (!this.making || !this.order) return null
    if (this.sliding) return { step: nextStep(this.bench, drinkById(this.order.wish.drinkId), this.order.wish), gesture: { kind: 'wait' } }
    const step = nextStep(this.bench, drinkById(this.order.wish.drinkId), this.order.wish)
    if (step.do === 'restart') return { step, gesture: { kind: 'tap', x: (settings.leftHanded ? 72 : 396) + 216, y: 428 } }
    if (step.station !== this.at) {
      const tab = this.tabs.get(step.station)!
      return { step, gesture: { kind: 'tap', x: tab.x + 50, y: tab.y + 14 } }
    }
    return { step, gesture: this.station[this.at].gesture(step) }
  }

  /** True once a blend is smooth, for automatic play-testing. */
  blending() {
    return (this.station.mix as MixStation).smooth
  }

  update(_time: number, delta: number) {
    const seconds = Math.min(delta, 50) / 1000
    this.room.update(delta)
    this.person?.update(delta)
    for (const friend of this.company) friend.update(delta)
    this.fx.update(delta)
    if (!this.making) return
    this.station[this.at].tick(seconds)
    // Tea keeps steeping while the player looks elsewhere.
    if (this.at !== 'brew') this.station.brew.tick(seconds)
    this.idle += seconds
    const teaching = this.teach()
    this.guide.update(delta)
    if (!teaching && this.patienceTotal) this.patience = Math.max(0, this.patience - seconds / this.patienceTotal)
    this.sun.setFrame(`sun-${Math.floor(this.patience * 8.99)}`).setVisible(this.patienceTotal !== null)
  }

  /** New gestures are shown at once, known ones only after a long pause on the first day. */
  private teach(): boolean {
    const hint = this.hint()
    const { save } = session
    if (!hint || (this.pinned?.id !== this.order?.wish.drinkId && save.day > 1)) {
      this.guide.hide()
      return false
    }
    const game = 'size' in hint.gesture && hint.gesture.kind !== 'rub' ? hint.gesture.kind : hint.step.do === 'technique' && hint.gesture.kind === 'hold' ? 'hold' : null
    const lesson = game ? `game-${game}` : hint.step.do
    const known = save.lessons.includes(lesson)
    const key = `${lesson}`
    if (game && known === false && this.lastStep !== key) this.lastStep = key
    else if (!game && this.lastStep.startsWith('game-')) {
      // The technique was finished, so its gesture counts as learned.
      if (!save.lessons.includes(this.lastStep)) session.save = { ...save, lessons: [...save.lessons, this.lastStep] }
      this.lastStep = ''
    }
    const firstDay = this.today.day === 1 && this.today.next < 5
    if (known && !(firstDay && this.idle > 6)) {
      this.guide.hide()
      return firstDay
    }
    this.guide.show(game ? GAME_LESSONS[game]! : LESSONS[hint.step.do], hint.gesture)
    return true
  }

}
