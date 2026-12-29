import type Phaser from 'phaser'
import { FRIENDS } from '../content/friends'
import { file } from './files'

const TIMES = ['morning', 'noon', 'evening', 'rain']
const IMAGES = ['front-day', 'front-night', 'bench-morning', 'bench-evening', ...TIMES.map((t) => `room-${t}`)]
const ATLASES = ['props', 'effects', 'people', ...TIMES.map((t) => `decor-${t}`), ...(FRIENDS.length ? ['friends'] : [])]
const SOUNDS = [
  'tap', 'place', 'perfect', 'scoop', 'pour', 'steep', 'ready', 'lift', 'pull', 'plop', 'ice', 'shake', 'whisk', 'smear', 'blend', 'torch', 'seal', 'slide', 'spill',
  'door', 'coins', 'buy', 'oops', 'happy', 'page', 'voice', 'fanfare',
  'music-title', 'music-day', 'music-groove', 'music-rain', 'music-rush', 'music-festival',
  'heat-day', 'heat-groove', 'heat-rain', 'heat-rush', 'heat-festival',
]

/** The street outside, light or dark like the player's own. */
export const street = (hour = new Date().getHours()) => (hour >= 18 || hour < 6 ? 'front-night' : 'front-day')

/** Queues everything that has not arrived yet, so trying again after a lost connection only fetches the rest. */
export function loadShop(scene: Phaser.Scene) {
  const { load, textures, cache } = scene
  for (const key of IMAGES) if (!textures.exists(key)) load.image(key, file(`${key}.png`))
  for (const key of ATLASES) if (!textures.exists(key)) load.atlas(key, file(`${key}.png`), file(`${key}.json`))
  for (const key of SOUNDS) if (!cache.audio.exists(key)) load.audio(key, file(`audio/${key}.m4a`))
}
