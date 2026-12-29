export interface Decor {
  /** "slot:style", which is also the name of the picture. */
  id: string
  slot: string
  style: string
  name: string
  price: number
  day: number
}

const list: [slot: string, day: number, price: number, styles: [style: string, name: string][]][] = [
  ['stools', 1, 180, [['green', 'Moss stools'], ['mango', 'Mango stools'], ['wood', 'Timber stools']]],
  ['window', 2, 160, [['herbs', 'Window herbs'], ['cactus', 'Tiny cacti'], ['snake', 'Snake plants']]],
  ['tables', 2, 260, [['marble', 'Pink marble tables'], ['wood', 'Oak tables'], ['teal', 'Teal tables']]],
  ['chairs', 3, 260, [['orange', 'Tuk-tuk chairs'], ['bentwood', 'Bentwood chairs'], ['green', 'Garden chairs']]],
  ['bench', 4, 480, [['cream', 'Curved cream bench'], ['rattan', 'Rattan bench'], ['velvet', 'Velvet bench']]],
  ['planter', 5, 300, [['moss', 'Moss bed'], ['fern', 'Fern bed'], ['flower', 'Flower bed']]],
  ['lamps', 6, 280, [['dome', 'Dome lamps'], ['stripe', 'Striped lamps'], ['woven', 'Woven lamps']]],
  ['rug', 8, 260, [['sun', 'Sun rug'], ['teal', 'Lagoon rug'], ['pink', 'Nom Yen rug']]],
  ['shelf', 9, 340, [['jars', 'Tea library'], ['plants', 'Plant shelves'], ['treasures', 'Curiosities']]],
  ['cups', 10, 120, [['party', 'Party straws'], ['teal', 'Teal straws'], ['mango', 'Mango straws']]],
  ['sign', 2, 420, [['mango', 'Tuk-tuk sign'], ['teal', 'Teal tuk-tuk sign'], ['pink', 'Pink tuk-tuk sign']]],
  ['mural', 3, 340, [['sunset', 'Sunset painting'], ['tea', 'Tea hills print'], ['shapes', 'Modern print']]],
  ['tree', 11, 760, [['olive', 'Indoor tree'], ['blossom', 'Blossom tree'], ['maple', 'Golden tree']]],
  ['neon', 14, 640, [['sunshine', 'Hello, Sunshine neon'], ['sip', 'Sip Sip Hooray neon'], ['later', 'Tea You Later neon']]],
  ['cat', 17, 500, [['orange', 'Chai the cat'], ['grey', 'Chai in grey'], ['cream', 'Chai in cream']]],
]

/** What the shop has on the first day: the whole look of the real place. Money buys other colours, and extras such as art, lamps, a rug and a cat. */
export const STARTING_DECOR = ['till:classic', 'cups:party', 'stools:green', 'window:snake', 'tables:marble', 'chairs:green', 'shelf:jars', 'bench:cream', 'planter:moss', 'tree:olive', 'sign:mango', 'neon:sunshine']

export const DECOR: readonly Decor[] = list.flatMap(([slot, day, price, styles]) =>
  styles.map(([style, name], i) => ({ id: `${slot}:${style}`, slot, style, name, price: Math.round((price * (1 + i * 0.15)) / 10) * 10, day: day + i * 5 })),
)

/** Slots from back to front, the order they are drawn in. The stools stand at the window, behind the tables. */
export const DECOR_ORDER = ['mural', 'neon', 'sign', 'shelf', 'planter', 'window', 'tree', 'rug', 'stools', 'bench', 'cat', 'chairs', 'tables', 'lamps', 'till', 'cups']
