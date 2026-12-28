import type { Base, Bottom, Flavour, Foam, Swirl, Top } from '../core/drinks'
import type { Made, Mix } from '../core/scoring'
import type { CupLook, Layer } from './cup'
import type { Ramp } from './palette'

type Tone = Pick<Layer, 'ramp' | 'tone'>
const t = (ramp: Ramp, tone: number): Tone => ({ ramp, tone })

/** Tea on its own, and after milk goes in. */
export const TEA_TONES: Record<Base, { plain: Tone; milky: Tone }> = {
  thai: { plain: t('cha', 0.7), milky: t('cha', 2.3) },
  green: { plain: t('moss', 3), milky: t('matcha', 3) },
  black: { plain: t('cocoa', 1.4), milky: t('wood', 4.6) },
  tuki: { plain: t('berry', 1), milky: t('ube', 3) },
  milk: { plain: t('white', 2.2), milky: t('white', 2.2) },
  lemonade: { plain: t('lemon', 2.6), milky: t('lemon', 2.6) },
}

export const FLAVOUR_TONES: Record<Flavour, Tone> = {
  pink: t('pink', 2.4), cocoa: t('cocoa', 1.8), okinawa: t('wood', 3), banana: t('lemon', 2.4), matcha: t('matcha', 2), rabbit: t('wall', 4), hazelnut: t('cocoa', 3.4), pistachio: t('moss', 3.4),
  yuzu: t('mango', 3.5), blueberry: t('berry', 1.7), lychee: t('pink', 3.4), peach: t('cha', 3.4), strawberry: t('red', 2.4), mulberry: t('berry', 0.8), sakura: t('pink', 2.2),
}

/** The colour of what is in the mixing jug. */
export function mixTone(mix: Mix): Tone {
  const strong = mix.flavours.filter((f) => f !== 'yuzu' && f !== 'banana')
  const [first, second] = strong.length ? strong : mix.flavours
  if (first) {
    const tone = FLAVOUR_TONES[first]
    // A second fruit softens the first, so every blend has its own shade.
    return mix.flavours.length > 1 && (second ?? mix.flavours.includes('banana')) ? { ramp: tone.ramp, tone: tone.tone + (second ? 0.6 : 0.9) } : tone
  }
  if (!mix.base) return t('white', 1)
  return mix.technique === 'shake' || mix.base === 'lemonade' ? TEA_TONES[mix.base].plain : TEA_TONES[mix.base].milky
}

const SWIRLS: Record<NonNullable<Made['swirl']>['kind'], Tone> = { cheesecake: t('wall', 4.2), oreo: t('white', 1.8), ube: t('ube', 3), ichigo: t('pink', 2.8), brown: t('cocoa', 1), shell: t('cocoa', 1) }
const FOAMS: Record<NonNullable<Made['foam']>['kind'], Tone> = { seasalt: t('white', 2.2), teacream: t('cha', 3.6), cheesesalt: t('lemon', 3), whipped: t('white', 3), pistachiocream: t('matcha', 2.7) }
const DUSTS = { biscoff: t('cha', 1.6), pistachio: t('moss', 2.6), cookiebits: t('ink', 1.6), kataifi: t('mango', 2.8), sugar: t('mango', 3.6) }

/** The main colour of every topping, for flying pieces and streams. */
export const EXTRA_TONES: Record<Bottom | Swirl | Foam | Top, Tone> = {
  pearls: t('ink', 2), small: t('cocoa', 2), jelly: t('wood', 2), grass: t('ink', 1), pudding: t('mango', 3), bomb: t('red', 3), mochi: t('white', 2),
  ...SWIRLS, ...FOAMS, ...DUSTS, lemon: t('lemon', 2), berries: t('berry', 1), strawberry: t('red', 2),
}

/** Turns the rules' cup into something the painter can draw. */
export function lookOf(cup: Made): CupLook {
  const last = cup.pours.at(-1)
  const layers: Layer[] = cup.pours.map((p) => ({ ...(p.liquid === 'mix' && cup.mix ? mixTone(cup.mix) : p.liquid === 'lemonade' ? t('lemon', 2.6) : t('white', 2.2)), amount: Math.min(p.amount, 1) }))
  const look: CupLook = { layers, ice: cup.ice * 3, sealed: cup.sealed }
  const bottoms = Object.entries(cup.bottoms) as [keyof Made['bottoms'], number][]
  if (bottoms.length) look.bottom = bottoms.map(([kind, scoops]) => ({ kind, scoops: scoops * (bottoms.length > 2 ? 0.6 : 1) }))
  if (cup.swirl && cup.swirl.amount > 0) {
    const tone = SWIRLS[cup.swirl.kind]
    if (cup.swirl.kind === 'brown' || cup.swirl.kind === 'shell') look.stripes = { ramp: tone.ramp, amount: cup.swirl.amount }
    else look.swirl = { ...tone, amount: cup.swirl.amount }
  }
  if (last?.liquid === 'mix' && cup.mix?.technique === 'pull' && !cup.foam) look.froth = cup.mix.quality
  if (cup.foam) look.foam = { ...FOAMS[cup.foam.kind], amount: cup.foam.amount }
  for (const top of cup.tops) {
    if (top === 'lemon') look.garnish ??= 'lemon'
    else if (top === 'berries') look.garnish = 'berries'
    else if (top === 'strawberry') look.garnish = 'strawberry'
    else if (top === 'sugar') [look.garnish, look.char] = [cup.torch > 0.4 ? 'brulee' : 'sugar', cup.torch / 0.9]
    else look.dust = { ...DUSTS[top], dome: top === 'kataifi' }
  }
  return look
}
