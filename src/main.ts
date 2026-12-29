import Phaser from 'phaser'
import { nowPlaying, startAudio } from './audio/audio'
import { onSaved, onUpdate, startPwa } from './platform/pwa'
import { followWindow, measure, spareBattery, zoomFor } from './render/screen'
import { Credits } from './scenes/Credits'
import { session } from './game/session'
import { Curtain } from './scenes/Curtain'
import { Decorate } from './scenes/Decorate'
import { Ending } from './scenes/Ending'
import { Morning } from './scenes/Morning'
import { Names } from './scenes/Names'
import { News } from './scenes/News'
import { Book, Pause, Settings } from './scenes/Overlays'
import { Recap } from './scenes/Recap'
import { Shop } from './scenes/Shop'
import { Shops } from './scenes/Shops'
import { Signature } from './scenes/Signature'
import { Splash } from './scenes/Splash'
import { Supplier } from './scenes/Supplier'
import { Title } from './scenes/Title'
import { Welcome } from './scenes/Welcome'

startPwa()
const view = measure()
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#28404e',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.NONE, width: view.width, height: view.height, zoom: zoomFor(view) },
  // Two fingers at most: one for each hand.
  input: { activePointers: 2 },
  banner: false,
  scene: [Splash, Welcome, Title, Names, Shops, Morning, Shop, Recap, Supplier, Decorate, Signature, Ending, Credits, Pause, Settings, Book, News, Curtain],
})
startAudio(game)
spareBattery(game)
onUpdate(() => game.scene.run('News'))
onSaved(() => game.scene.isActive('News') || game.scene.run('News', { saved: true }))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void session.keepNow()
})
followWindow(game)
// Automatic play-tests ask for this. It changes nothing in the game.
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { game, session, nowPlaying })
