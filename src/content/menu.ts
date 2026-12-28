import type { Bottom, Drink, Flavour, Recipe, Series, Size } from '../core/drinks'

type Hints = [taglish: string, describe: string, riddle: string]

const full = [{ liquid: 'mix' as const, amount: 0.92 }]
const pearls = { pearls: 1 }

function drink(series: Series, id: string, name: string, prices: Partial<Record<Size, number>>, day: number, made: string, recipe: Partial<Recipe> & Pick<Recipe, 'base'>, hints: Hints): Drink {
  return {
    id, name, series, prices, day, made,
    recipe: { flavours: [], technique: 'pull', bottoms: {}, pours: full, tops: [], torch: false, ...recipe },
    hints: { taglish: hints[0], describe: hints[1], riddle: hints[2] },
  }
}

const milky = (flavours: Flavour[], rest: Partial<Recipe> = {}) => ({ base: 'milk' as const, flavours, ...rest })
const fruit = (flavours: Flavour[], tops: Recipe['tops'] = ['lemon']) => ({ base: 'lemonade' as const, flavours: ['yuzu' as const, ...flavours], technique: 'shake' as const, tops })
const tuki: Partial<Record<Bottom, number>> = { pearls: 1, small: 1 }
const tiger: Partial<Recipe> = { bottoms: { pearls: 1, jelly: 1 }, swirl: 'brown', foam: 'teacream', tops: ['sugar'], torch: true }

/** The shop's full menu. Prices are the ones printed on it, in pesos. */
export const MENU: readonly Drink[] = [
  drink('classics', 'cha-yen', 'Cha Yen', { R: 110, L: 120 }, 1, 'Thai milk tea', { base: 'thai' },
    ["'Yung orange po na classic, 'yung hinihila pa.", 'The orange one. Creamy, a bit smoky, tastes like a street market at dusk.', 'I am the colour of a tuk-tuk at sunset, and I get taller every time you drop me.']),
  drink('classics', 'nom-yen', 'Nom Yen', { R: 110, L: 125 }, 2, 'Thai pink milk', milky(['pink'], { technique: 'none' }),
    ["Yung pink po, 'yung matamis na gatas.", 'The pink milk. No tea in it at all, just happiness.', 'I blush all day, yet there is no tea to embarrass me.']),
  drink('classics', 'signature', 'Signature Milk Tea with Pearls', { R: 95, L: 105 }, 3, 'Signature milk tea, black and honey pearls', { base: 'black', bottoms: pearls },
    ['Milk tea lang po, \'yung signature, may pearls.', 'Your plain brown milk tea, the house one, with the two-colour pearls.', 'I wear the house name, and I keep black and gold marbles at my feet.']),
  drink('classics', 'koko-yen', 'Koko Yen', { R: 100, L: 110 }, 4, 'Thai cocoa', milky(['cocoa']),
    ['Yung tsokolate po na malamig, \'yung Thai.', 'Cold cocoa, pulled until it foams. No pearls, no fuss.', 'I was a bean, then a powder, and now I am flying between two jugs.']),
  drink('classics', 'okinawa', 'Roasted Okinawa with Pearls', { R: 100, L: 115 }, 5, 'Milk tea, roasted Okinawa, black and honey pearls', { base: 'black', flavours: ['okinawa'], bottoms: pearls },
    ['Yung milk tea na may sunog na asukal, may pearls din.', 'Milk tea that tastes like a campfire made of brown sugar. Pearls too.', 'An island gave me its sugar, and a fire gave me its smoke.']),
  drink('classics', 'banana-milk', 'Banana Milk with Pearls', { R: 110, L: 125 }, 6, 'Fresh milk, banana, black and honey pearls', milky(['banana'], { technique: 'none', bottoms: pearls }),
    ['Gatas po na saging, lagyan ng pearls.', 'Yellow milk. Monkeys would queue for it. With pearls.', 'Peel me, pour me, and drop marbles in me.']),
  drink('classics', 'cha-khiao', 'Cha Khiao', { R: 110, L: 120 }, 7, 'Jasmine Thai green milk tea', { base: 'green' },
    ['Yung green na milk tea, amoy bulaklak.', 'The green milk tea that smells like jasmine. Not the powdery one.', 'I am green, but I was never whisked. Flowers slept beside me.']),
  drink('classics', 'ruby', 'Thai Ruby Lemonade', { L: 100 }, 8, 'Thai tea, fresh lemonade', { base: 'thai', technique: 'shake', pours: [{ liquid: 'lemonade', amount: 0.46 }, { liquid: 'mix', amount: 0.46 }], tops: ['lemon'] },
    ['Lemonade po na may Thai tea sa ibabaw, \'yung pula.', 'Two layers, lemonade below and red tea on top. Looks like a gem.', 'A jewel floats on something sour.']),
  drink('classics', 'emerald', 'Thai Emerald Lemonade', { L: 100 }, 8, 'Thai tea, real lemon', { base: 'green', technique: 'shake', pours: [{ liquid: 'lemonade', amount: 0.46 }, { liquid: 'mix', amount: 0.46 }], tops: ['lemon'] },
    ['Lemonade na may green tea po, malinaw lang.', 'Green tea sitting on lemonade, no milk. Very clear, very sour.', "The ruby's green cousin, just as sour about it."]),

  drink('panda', 'tuki-panda', 'Tuki Panda Milk Tea', { R: 95, L: 105 }, 12, 'Tuki blend, black and honey pearls, small pearls', { base: 'tuki', bottoms: tuki },
    ['Yung panda po, \'yung may malaki at maliit na pearls.', 'The panda one with big pearls and tiny pearls.', 'Black marbles, white beads. I am an animal that forgot its bamboo.']),
  drink('panda', 'tuki-overload', 'Tuki Panda Overload', { R: 110, L: 120 }, 13, 'Tuki blend, all pearls, grass jelly, caramel pudding', { base: 'tuki', bottoms: { ...tuki, grass: 1, pudding: 1 } },
    ['Yung panda na punong-puno, may gulaman at pudding.', 'The panda with everything: two pearls, grass jelly and pudding.', 'My panda could not choose, so it packed the whole kitchen.']),
  drink('panda', 'tuki-cheesecake', 'Tuki Panda Cheesecake', { R: 120, L: 140 }, 21, 'Tuki blend, all pearls, cheesecake', { base: 'tuki', bottoms: tuki, swirl: 'cheesecake' },
    ['Panda po na may cheesecake sa gilid.', 'The panda, both pearls, with cheesecake smeared around the cup.', 'A panda leaned on a cheesecake and left a mark.']),

  drink('cheesecake', 'premium', 'Premium Cheesecake Milk Tea with Pearls', { R: 120, L: 140 }, 16, 'Signature milk tea, cheesecake, black and honey pearls', { base: 'black', bottoms: pearls, swirl: 'cheesecake' },
    ['House milk tea po, may cheesecake at pearls.', 'The house milk tea with clouds of cheesecake on the wall, and pearls.', 'The house wears a cream coat and gold buttons.']),
  drink('cheesecake', 'oreo-cheesecake', 'Oreo Cheesecake Milk Tea', { R: 125, L: 145 }, 17, 'Signature milk tea, Oreo cheesecake', { base: 'black', swirl: 'oreo' },
    ['Milk tea na may cookies and cream na cheesecake.', 'House milk tea with the speckled cookie cheesecake.', 'My walls have freckles, and the freckles taste of cookies.']),
  drink('cheesecake', 'thai-cheesecake', 'Thai Milk Tea Cheesecake', { R: 130, L: 150 }, 18, 'Thai milk tea, cheesecake', { base: 'thai', swirl: 'cheesecake' },
    ['Cha Yen po pero may cheesecake.', 'The orange classic, with white cheesecake swirls.', 'A tiger drawn in cream: orange with pale stripes.']),
  drink('cheesecake', 'pink-cheesecake', 'Pink Milk Cheesecake', { R: 130, L: 160 }, 19, 'Nom Yen, cheesecake', milky(['pink'], { technique: 'none', swirl: 'cheesecake' }),
    ['Nom Yen na may cheesecake po.', 'The pink one, dressed up with cheesecake.', 'The blushing one married a cake.']),
  drink('cheesecake', 'cocoa-oreo', 'Dark Cocoa Oreo Cheesecake', { R: 120, L: 140 }, 20, 'Dark cocoa, Oreo cheesecake', milky(['cocoa'], { swirl: 'oreo' }),
    ['Tsokolate po na may Oreo cheesecake.', 'Dark chocolate with cookie cheesecake. Midnight in a cup.', 'Night falls on a field of cookies.']),
  drink('cheesecake', 'ube-cheesecake', 'Ube Cheesecake Milk Tea', { R: 140, L: 170 }, 31, 'Signature milk tea, ube cheesecake', { base: 'black', swirl: 'ube' },
    ['Milk tea po na may ube na cheesecake.', 'House milk tea with purple swirls. My lola would approve.', 'Purple rivers on brown land.']),
  drink('cheesecake', 'hazelnut-cheesecake', 'Hazelnut Cheesecake', { R: 140, L: 170 }, 32, 'Signature milk tea, hazelnut, cheesecake', { base: 'black', flavours: ['hazelnut'], swirl: 'cheesecake' },
    ['Milk tea na may hazelnut at cheesecake po.', 'House milk tea, nutty, with white cheesecake swirls.', 'A squirrel spilled its winter savings on my cake.']),
  drink('cheesecake', 'ichigo-cheesecake', 'Choco Ichigo Cheesecake', { R: 140, L: 170 }, 33, 'Chocolate milk, strawberry cheesecake', milky(['cocoa'], { technique: 'none', swirl: 'ichigo' }),
    ['Chocolate milk po na may strawberry cheesecake.', 'Chocolate milk with pink strawberry swirls. Do not pull it, please.', 'Cocoa on the inside, strawberries on the walls, and nobody threw me in the air.']),

  drink('specialty', 'black-tiger', 'Black Fire Tiger', { R: 130, L: 160 }, 14, 'Milk, signature tea cream, creme brulee, pearls, brown sugar jelly', milky([], { ...tiger, technique: 'none', pours: [{ liquid: 'milk', amount: 0.82 }] }),
    ['Yung tiger po na sinusunog, \'yung gatas lang.', 'White milk with dark stripes, and the top is set on fire. No tea.', 'I have stripes and I play with fire, but I do not bite.']),
  drink('specialty', 'royal-tiger', 'Royal Fire Tiger', { R: 130, L: 160 }, 15, 'Thai tea, signature tea cream, creme brulee, pearls, brown sugar jelly', { base: 'thai', ...tiger, pours: [{ liquid: 'mix', amount: 0.82 }] },
    ['Yung tiger na sinusunog, pero Thai tea.', 'The burning tiger, but the orange, royal one.', 'My brother is white with stripes. I am orange, and I got the crown.']),
  drink('specialty', 'cocoa-seasalt', 'Dark Cocoa Sea Salt', { R: 130 }, 22, 'Dark cocoa, sea salt cream', milky(['cocoa'], { foam: 'seasalt', pours: [{ liquid: 'mix', amount: 0.76 }] }),
    ['Tsokolate po na may maalat na cream.', 'Dark cocoa under salty foam. Like a beach at night.', 'The sea came to sleep on top of the chocolate.']),
  drink('specialty', 'matcha-seasalt', 'Matcha Milk Tea Sea Salt', { R: 120 }, 23, 'Matcha milk tea, sea salt cream', milky(['matcha'], { technique: 'whisk', foam: 'seasalt', pours: [{ liquid: 'milk', amount: 0.36 }, { liquid: 'mix', amount: 0.4 }] }),
    ['Matcha po na may maalat na cream, dalawang layer.', 'Milk below, whisked green above, salty foam on top.', 'I was powder until somebody drew quick circles in me. Then came the tide.']),
  drink('specialty', 'rabbit-seasalt', 'White Rabbit Sea Salt', { R: 120 }, 24, 'White Rabbit milk tea, sea salt cream', { base: 'black', flavours: ['rabbit'], foam: 'seasalt', pours: [{ liquid: 'mix', amount: 0.76 }] },
    ['Yung candy po na White Rabbit, may maalat na cream.', 'Milk tea that tastes like the candy with edible paper. Salty foam.', 'A rabbit you can chew hopped into the sea.']),
  drink('specialty', 'biscoff', 'Biscoff Cheese Salt Milk Tea', { R: 150, L: 170 }, 30, 'Milk tea, cheese salt, Lotus Biscoff', { base: 'black', foam: 'cheesesalt', tops: ['biscoff'], pours: [{ liquid: 'mix', amount: 0.76 }] },
    ['Milk tea po na may keso at Biscoff.', 'House milk tea, cheesy salted foam, crushed caramel biscuit.', 'An aeroplane biscuit landed on a cheese cloud.']),
  drink('specialty', 'pistachio-royale', 'Pistachio Chocolat Royale', { R: 170 }, 35, 'Blended chocolate, Oreo bits, pistachio cream, ground pistachio', milky(['cocoa'], { technique: 'blend', foam: 'pistachiocream', tops: ['cookiebits', 'pistachio'], pours: [{ liquid: 'mix', amount: 0.76 }] }),
    ['Blended chocolate po, \'yung may pistachio cream.', 'Blended chocolate, green nut cream, cookie bits and crushed nuts.', 'A green crown on a chocolate king.']),
  drink('specialty', 'pistachio-knafeh', 'Pistachio Knafeh', { R: 190 }, 36, 'Blended pistachio, chocolate shell, whipped cream, pistachio, toasted kataifi', milky(['pistachio'], { technique: 'blend', swirl: 'shell', foam: 'whipped', tops: ['pistachio', 'kataifi'], pours: [{ liquid: 'mix', amount: 0.76 }] }),
    ['Yung viral po na Dubai, pistachio, may crispy sa ibabaw.', 'Blended pistachio, chocolate shell, whipped cream, nuts and golden threads.', 'I wear a nest of golden thread, and everyone films me before they drink me.']),

  drink('fruit', 'honey-yuzu', 'Honey Yuzu Lemonade', { L: 95 }, 9, 'Fresh lemonade, honey yuzu lemon', fruit([]),
    ['Lemonade po na may honey yuzu, simple lang.', 'Just honey yuzu and lemonade. My throat hurts.', 'A bee and a citrus tree walk into a cup.']),
  drink('fruit', 'blueberry-yuzu', 'Blueberry Yuzu Lemonade', { L: 120 }, 10, 'Lemonade, blueberries, honey yuzu lemon', fruit(['blueberry'], ['lemon', 'berries']),
    ['Yuzu lemonade po na may blueberry.', 'The purple lemonade with whole blueberries on top.', 'The blues, but sour, with a lemon solo.']),
  drink('fruit', 'banana-berry', 'Banana Berry Yuzu Lemonade', { L: 125 }, 11, 'Lemonade, blueberries, banana, honey yuzu lemon', fruit(['blueberry', 'banana'], ['lemon', 'berries']),
    ['Blueberry lemonade po na may saging.', 'Blueberries and banana in lemonade. Trust me.', 'The blues hired a yellow drummer.']),
  drink('fruit', 'lychee-peach', 'Lychee Honey Peach', { L: 140 }, 25, 'Lychee, honey peach, yuzu lemonade', fruit(['lychee', 'peach']),
    ['Lychee at peach po, \'yung fruity.', 'Lychee and honey peach together. Soft, floral, golden.', 'One wears a rough red shell, one wears fuzz. Undress them both.']),
  drink('fruit', 'jungle-berry', 'Jungle Berry', { L: 140 }, 26, 'Strawberry, banana, yuzu lemonade', fruit(['strawberry', 'banana'], ['lemon', 'strawberry']),
    ['Strawberry banana po na lemonade.', 'Strawberry and banana, like a smoothie that went outside.', 'A red heart and a yellow moon got lost among the vines.']),
  drink('fruit', 'mulberry-peach', 'Mulberry Honey Peach', { L: 140 }, 27, 'Mulberry, honey peach, yuzu lemonade', fruit(['mulberry', 'peach'], ['lemon', 'berries']),
    ['Mulberry at peach po.', 'Deep purple mulberry with honey peach.', 'Silkworms envy my first half. Bees envy my second.']),
  drink('fruit', 'strawberry-sakura', 'Strawberry Sakura', { L: 140 }, 28, 'Strawberry, cherry blossom, yuzu lemonade', fruit(['strawberry', 'sakura'], ['lemon', 'strawberry']),
    ['Yung strawberry po na may bulaklak na pink.', 'Strawberry with cherry blossom. Spring, basically.', 'I am red fruit under falling petals.']),

  drink('titan', 'premium-titan', 'Premium Cheesecake Titan with Pearls', { T: 175 }, 29, 'Signature milk tea, cheesecake, double pearls', { base: 'black', bottoms: { pearls: 2 }, swirl: 'cheesecake' },
    ['Yung pinakamalaki po, cheesecake milk tea, daming pearls.', 'The giant house cheesecake milk tea. Double pearls.', 'A giant in a cream coat with twice the buttons.']),
  drink('titan', 'oreo-titan', 'Oreo Cheesecake Titan', { T: 185 }, 29, 'Signature milk tea, Oreo cheesecake', { base: 'black', swirl: 'oreo' },
    ['Titan po na Oreo cheesecake.', 'The giant cookie cheesecake milk tea.', 'A freckled giant.']),
  drink('titan', 'pink-titan', 'Pink Milk Cheesecake Titan', { T: 220 }, 34, 'Nom Yen, cheesecake', milky(['pink'], { technique: 'none', swirl: 'cheesecake' }),
    ['Titan po na pink, may cheesecake.', 'The giant pink one with cheesecake.', 'A giant who blushes.']),
  drink('titan', 'ichigo-titan', 'Choco Ichigo Cheesecake Titan', { T: 225 }, 34, 'Chocolate milk, strawberry cheesecake', milky(['cocoa'], { technique: 'none', swirl: 'ichigo' }),
    ['Titan po na chocolate, strawberry cheesecake.', 'The giant chocolate milk with strawberry swirls.', 'A chocolate giant painted with strawberries.']),
]

const byId = new Map(MENU.map((d) => [d.id, d]))

/** The drink the player designed for the festival. There is one per shop, so it is swapped in when a shop is opened. */
let mine: Drink | null = null
export const useCreation = (drink: Drink | null) => (mine = drink)
export const MINE = 'mine'

export function drinkById(id: string): Drink {
  const found = id === MINE ? mine : byId.get(id)
  if (!found) throw new Error(`No drink called ${id}`)
  return found
}

/** Extras a customer can ask for, with menu prices. */
export const ADDONS: Record<Bottom, { name: string; price: number; day: number }> = {
  pearls: { name: 'black and honey pearls', price: 15, day: 4 },
  small: { name: 'small pearls', price: 20, day: 12 },
  jelly: { name: 'brown sugar jelly', price: 20, day: 14 },
  grass: { name: 'grass jelly', price: 20, day: 13 },
  pudding: { name: 'caramel pudding', price: 20, day: 13 },
  bomb: { name: 'strawberry bombs', price: 20, day: 17 },
  mochi: { name: 'mochi', price: 25, day: 19 },
}
