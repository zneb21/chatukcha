import Phaser from 'phaser'
import { startAudio } from './audio/audio'
import { startPwa } from './platform/pwa'
import { followWindow, measure, zoomFor } from './render/screen'
import { Check } from './scenes/Check'
import { Splash } from './scenes/Splash'

startPwa()
const view = measure()
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2e1f2f',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.NONE, width: view.width, height: view.height, zoom: zoomFor(view) },
  // Two fingers at most: one for each hand.
  input: { activePointers: 2 },
  banner: false,
  scene: [Splash, Check],
})
startAudio(game)
followWindow(game)
