import type Phaser from 'phaser'
import type { Pixels } from './pixels'

/** Puts a painted picture on the graphics card under `key`, replacing an older one of the same size. */
export function upload(scene: Phaser.Scene, key: string, picture: Pixels): string {
  const { textures } = scene
  let texture = textures.exists(key) ? (textures.get(key) as Phaser.Textures.CanvasTexture) : null
  if (texture && (texture.width !== picture.width || texture.height !== picture.height)) {
    textures.remove(key)
    texture = null
  }
  texture ??= textures.createCanvas(key, picture.width, picture.height)!
  texture.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0)
  texture.refresh()
  return key
}
