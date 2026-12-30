export type UpgradeId =
  | 'filter' | 'pitchers' | 'bell' | 'jars' | 'kettle' | 'balance' | 'whisk' | 'torch' | 'guide' | 'ladle' | 'sealer' | 'fan' | 'music' | 'sign' | 'helper'

export interface Upgrade {
  id: UpgradeId
  name: string
  group: 'Brew' | 'Pull' | 'Build' | 'Comfort' | 'Team'
  /** What each tier does, in the words shown to the player. */
  tiers: { text: string; price: number; day: number }[]
}

export const UPGRADES: readonly Upgrade[] = [
  { id: 'filter', name: 'Cloth filter', group: 'Brew', tiers: [
    { text: 'Tighter weave. More time to catch the perfect steep.', price: 160, day: 2 },
    { text: 'Double stitched. Even more time.', price: 380, day: 10 },
    { text: "P'Nok's own pattern. The most forgiving steep.", price: 720, day: 22 } ] },
  { id: 'pitchers', name: 'Tea pitcher', group: 'Brew', tiers: [
    { text: 'One brew makes 6 cups, not 4.', price: 260, day: 4 },
    { text: 'One brew makes 8 cups.', price: 640, day: 17 } ] },
  { id: 'bell', name: 'Steep bell', group: 'Brew', tiers: [{ text: 'Rings the moment the tea is perfect.', price: 220, day: 5 }] },
  { id: 'jars', name: 'Tea warmer', group: 'Brew', tiers: [
    { text: 'Tea stays fresh for 9 customers, not 6.', price: 240, day: 7 },
    { text: 'Tea stays fresh all day.', price: 560, day: 19 } ] },
  { id: 'kettle', name: 'Kettle', group: 'Brew', tiers: [
    { text: 'Pours faster.', price: 180, day: 6 },
    { text: 'Pours faster still.', price: 420, day: 18 } ] },
  { id: 'balance', name: 'Pulling pitchers', group: 'Pull', tiers: [
    { text: 'Better balance. The ribbon wobbles less.', price: 200, day: 3 },
    { text: 'Hammered steel. A steadier ribbon.', price: 460, day: 13 },
    { text: 'Made for you by Tatay Dodong. Steady as a road.', price: 820, day: 26 } ] },
  { id: 'whisk', name: 'Shaker and whisk', group: 'Pull', tiers: [
    { text: 'Shaking and whisking take less work.', price: 280, day: 9 },
    { text: 'Even less work.', price: 520, day: 23 } ] },
  { id: 'torch', name: 'Torch', group: 'Build', tiers: [
    { text: 'A wider flame. Harder to burn the sugar.', price: 340, day: 15 },
    { text: 'The gentlest flame.', price: 620, day: 27 } ] },
  { id: 'guide', name: 'Marked cups', group: 'Build', tiers: [
    { text: 'Pour lines glow as you get close.', price: 180, day: 3 },
    { text: 'The pour slows down near the line.', price: 480, day: 16 } ] },
  { id: 'ladle', name: 'Swirl spatula', group: 'Build', tiers: [{ text: 'Swirls cover the cup faster.', price: 360, day: 17 }] },
  { id: 'sealer', name: 'Sealer', group: 'Build', tiers: [{ text: 'Quick seal. Press lids in an instant.', price: 240, day: 8 }] },
  { id: 'fan', name: 'Desk fan', group: 'Comfort', tiers: [
    { text: 'Customers wait a little longer.', price: 220, day: 5 },
    { text: 'Customers wait longer still.', price: 520, day: 20 } ] },
  { id: 'music', name: 'Speakers', group: 'Comfort', tiers: [
    { text: 'Good music makes waiting easier.', price: 260, day: 11 },
    { text: 'People start to dance in the queue.', price: 580, day: 24 } ] },
  { id: 'sign', name: 'Shop sign', group: 'Comfort', tiers: [
    { text: 'Better tips.', price: 300, day: 6 },
    { text: 'Better tips again.', price: 600, day: 21 },
    { text: 'The best tips in the arcade.', price: 900, day: 33 } ] },
  { id: 'helper', name: 'Hire Mika', group: 'Team', tiers: [
    { text: 'Mika keeps the tea pitchers full.', price: 700, day: 25 },
    { text: 'Mika seals great cups for you too.', price: 900, day: 31 } ] },
]

export const upgradeById = (id: UpgradeId): Upgrade => UPGRADES.find((u) => u.id === id)!
