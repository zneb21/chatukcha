import type Phaser from 'phaser'
import { play } from '../audio/audio'
import { drinkById, MENU } from '../content/menu'
import { upgradeById, UPGRADES, type UpgradeId } from '../content/upgrades'
import type { Drink } from '../core/drinks'
import type { Size } from '../core/drinks'
import { BOARD_SIZE, buyRecipe, buyUpgrade, nextTier, recipePrice, recipesForSale, tier, toggleBoard, type Save } from '../core/progress'
import { idealCup } from '../core/scoring'
import { session } from '../game/session'
import { CupView } from '../render/cupView'
import { Fx } from '../render/fx'
import { lookOf } from '../render/look'
import { tint } from '../render/palette'
import { Button } from '../ui/button'
import { eveningBar, heading, label, pesos, purse } from '../ui/kit'
import { nicheTexture, paperTexture } from '../ui/skin'
import { StageScene } from './stage'

type Tab = 'recipes' | 'tools' | 'board'
const PER_PAGE = 6
const WIDTH = 282
const HEIGHT = 74

/** Picture for each upgrade, from the workbench props. */
const PICTURES: Record<UpgradeId, string> = {
  filter: 'filter-thai', pitchers: 'pitcher', bell: 'sun-0', jars: 'jar-thai', kettle: 'kettle', balance: 'steel', whisk: 'whisk', torch: 'torch', guide: 'tin', ladle: 'scoop-thai', sealer: 'sealer',
  fan: 'sun-2', music: 'icon-sound', sign: 'icon-heart', helper: 'icon-people',
}

export function drinkPicture(scene: Phaser.Scene, x: number, y: number, drink: Drink, small = true) {
  const size = Object.keys(drink.prices)[0] as Size
  const cup = idealCup(drink, { drinkId: drink.id, size, sugar: 'signature', ice: 'regular' })
  return new CupView(scene, x, y, small ? `small${size}` : size, { ...lookOf({ ...cup, sealed: false }), straw: 'mango' })
}

/** The supplier's catalogue: new recipes, better tools, and the menu board once it is full. */
export class Supplier extends StageScene {
  private fx!: Fx
  private tab: Tab = 'recipes'
  private page = 0

  constructor() {
    super('Supplier')
  }

  create({ tab = 'recipes', page = 0 }: { tab?: Tab; page?: number }) {
    this.fresh()
    this.tab = tab
    const { view } = this
    const { save } = session
    this.add.image(0, 0, 'bench-evening').setOrigin(0)
    heading(this, 176, view.top + 24, { recipes: 'New recipes', tools: 'Better tools', board: "Today's menu" }[tab])
    purse(this, 638, view.top + 11, save.money)
    const cards = { recipes: () => this.recipes(save).concat(this.soon(save).slice(0, Math.max(0, PER_PAGE - recipesForSale(save).length))), tools: () => this.tools(save), board: () => this.board(save) }[tab]()
    const pages = Math.max(1, Math.ceil(cards.length / PER_PAGE))
    this.page = Math.min(page, pages - 1)
    const top = view.top + 48
    // Cards grow to fill taller screens.
    const gap = Math.min(100, Math.floor((410 - top) / 3))
    const spare = Math.max(0, Math.floor((gap - 8 - HEIGHT) / 2))
    cards.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((draw, i) => {
      const box = this.add.container(66 + (i % 2) * (WIDTH + 8), top + spare + Math.floor(i / 2) * gap)
      box.add(this.add.image(0, -spare, paperTexture(this, WIDTH, HEIGHT + spare * 2)).setOrigin(0))
      draw(box)
    })
    if (!cards.length) this.add.image(view.cx, 236, paperTexture(this, 420, 36)).setOrigin(0.5, 0)
    if (!cards.length) label(this, view.cx, 250, tab === 'recipes' ? 'You know every recipe the supplier has today. More arrive soon.' : 'Nothing new for the workbench today.', { align: 0.5 })
    if (pages > 1) {
      new Button(this, 330, view.top + 11, 'Back', { font: 'small', height: 26, ramp: 'wall', onTap: () => this.again(this.page - 1) }).setEnabled(this.page > 0)
      new Button(this, 386, view.top + 11, `More  ${this.page + 1}/${pages}`, { font: 'small', height: 26, ramp: 'wall', onTap: () => this.again(this.page + 1) }).setEnabled(this.page < pages - 1)
    }
    eveningBar(this, 'Supplier', tab)
    this.fx = new Fx(this, this.add.container())
  }

  private again(page = this.page) {
    this.scene.restart({ tab: this.tab, page })
  }

  private bought(next: Save | null, box: Phaser.GameObjects.Container) {
    if (!next) return play('oops')
    session.save = next
    void session.keep()
    play('buy')
    this.input.enabled = false
    this.fx.show('burst', box.x + 40, box.y + 36, { fps: 20 })
    this.tweens.add({ targets: box, y: box.y - 5, duration: 90, yoyo: true })
    this.time.delayedCall(560, () => this.again())
  }

  private recipes(save: Save) {
    return recipesForSale(save).map((drink) => (box: Phaser.GameObjects.Container) => {
      const price = recipePrice(drink)
      box.add([this.add.image(6, 5, nicheTexture(this, 52, 64)).setOrigin(0), drinkPicture(this, 32, 61, drink)])
      box.add(label(this, 62, 9, drink.name, { width: 208, ramp: 'red', step: 1 }))
      box.add(label(this, 62, 9 + (drink.name.length > 30 ? 24 : 13), drink.made, { width: 146 }))
      const sells = Math.min(...Object.values(drink.prices))
      box.add(label(this, 62, 56, `Sells for ${pesos(sells)}`, { ramp: 'teal', step: 1 }))
      box.add(new Button(this, WIDTH - 72, 40, pesos(price), { width: 64, height: 26, font: 'small', sound: null, onTap: () => this.bought(buyRecipe(session.save, drink.id), box) }).setEnabled(save.money >= price))
    })
  }

  /** What the supplier brings later, so there is always something to look forward to. */
  private soon(save: Save) {
    return MENU.filter((d) => d.day > save.day).sort((a, b) => a.day - b.day).map((drink) => (box: Phaser.GameObjects.Container) => {
      box.add([this.add.image(6, 6, nicheTexture(this, 52, 62)).setOrigin(0), drinkPicture(this, 32, 60, drink)])
      box.add(this.add.rectangle(7, 7, 50, 60, tint('teal', 1), 0.55).setOrigin(0))
      box.add(label(this, 66, 12, drink.name, { width: 204, ramp: 'teal', step: 1 }))
      box.add(label(this, 66, 52, `Arrives on day ${drink.day}`, { ramp: 'stone', step: 1 }))
    })
  }

  private tools(save: Save) {
    const order = [...UPGRADES].sort((a, b) => Number(Boolean(nextTier(save, b.id))) - Number(Boolean(nextTier(save, a.id))))
    return order.filter((u) => nextTier(save, u.id) || tier(save, u.id) > 0).map(({ id }) => (box: Phaser.GameObjects.Container) => {
      const upgrade = upgradeById(id)
      const next = nextTier(save, id)
      const have = tier(save, id)
      box.add(this.add.image(6, 5, nicheTexture(this, 62, 64)).setOrigin(0))
      const picture = this.add.image(37, 36, 'props', PICTURES[id])
      const { width, height } = picture
      if (height > 52 || width > 52) picture.setCrop(Math.max(0, (width - 52) / 2), 0, 52, 52).setY(36 + Math.max(0, (height - 52) / 2))
      box.add(picture)
      box.add(label(this, 72, 9, upgrade.name, { ramp: 'red', step: 1 }))
      const level = this.add.graphics()
      for (let i = 0; i < upgrade.tiers.length; i++) level.fillStyle(i < have ? tint('mango', 1) : tint('wall', 1)).fillRoundedRect(WIDTH - 18 - (upgrade.tiers.length - i) * 10, 9, 8, 8, 2).fillStyle(i < have ? tint('mango', 3) : tint('wall', 3)).fillRect(WIDTH - 17 - (upgrade.tiers.length - i) * 10, 10, 6, 5)
      box.add(level)
      box.add(label(this, 72, 23, next?.text ?? upgrade.tiers[have - 1]?.text ?? '', { width: next ? 130 : 196 }))
      if (next) box.add(new Button(this, WIDTH - 72, 40, pesos(next.price), { width: 64, height: 26, font: 'small', sound: null, onTap: () => this.bought(buyUpgrade(session.save, id), box) }).setEnabled(save.money >= next.price))
      else box.add(label(this, WIDTH - 14, 56, have === upgrade.tiers.length ? 'Best there is' : 'More later', { align: 1, ramp: 'teal', step: 1 }))
    })
  }

  private board(save: Save) {
    return save.recipes.map(drinkById).map((drink) => (box: Phaser.GameObjects.Container) => {
      const on = save.board.includes(drink.id)
      box.add([this.add.image(6, 5, nicheTexture(this, 52, 64)).setOrigin(0), drinkPicture(this, 32, 61, drink)])
      box.add(label(this, 62, 9, drink.name, { width: 208, ramp: 'red', step: 1 }))
      box.add(label(this, 62, 34, on ? 'On the menu' : 'Resting', { ramp: on ? 'teal' : 'stone', step: 1 }))
      box.add(label(this, 62, 52, `${save.board.length} of ${BOARD_SIZE} places used`))
      if (drink.id === 'cha-yen') return
      box.add(new Button(this, WIDTH - 82, 40, on ? 'Take off' : 'Put on', { width: 74, height: 26, font: 'small', ramp: on ? 'wall' : 'mango', onTap: () => {
        session.save = toggleBoard(session.save, drink.id)
        void session.keep()
        this.again()
      } }).setEnabled(on || save.board.length < BOARD_SIZE))
    })
  }

  update(_time: number, delta: number) {
    this.fx.update(delta)
  }
}
