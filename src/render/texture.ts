import type Phaser from 'phaser'
import type { Pixels } from './pixels'

/** Seconds until a moving drink is painted again. A device that is struggling already paints it every second frame. */
export const pace = (wish: number, frame: number) => (frame > 0.045 ? Math.max(wish, frame * 1.6) : wish)

/** What each moving picture showed last. */
const shown = new WeakMap<Pixels, Uint32Array>()

/** Whether anything in the picture changed since it was last asked. */
function changed(picture: Pixels) {
  const now = new Uint32Array(picture.data.buffer)
  const before = shown.get(picture)
  if (before?.every((pixel, i) => pixel === now[i])) return false
  if (before) before.set(now)
  else shown.set(picture, now.slice())
  return true
}

/**
 * Puts a painted picture on the graphics card under `key`, replacing an older one of the same size.
 * Drinks do this many times a second, so their pixels are written over the old ones in place, and only when they changed.
 */
export function upload(scene: Phaser.Scene, key: string, picture: Pixels): string {
  const { textures } = scene
  const { data, width, height } = picture
  if (textures.exists(key)) {
    const texture = textures.get(key) as Phaser.Textures.CanvasTexture
    const card = texture.source[0]?.glTexture
    if (card && texture.width === width && texture.height === height) {
      if (!changed(picture)) return key
      const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer
      const { gl } = renderer
      const pixels = new Uint8Array(data.buffer)
      renderer.glTextureUnits.bind(card, 0)
      renderer.glWrapper.updateTexturing({ texturing: { flipY: card.flipY, premultiplyAlpha: card.pma } })
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      // Kept for when the tablet takes the graphics card away and gives it back.
      card.pixels = pixels
      return key
    }
    textures.remove(key)
  }
  const texture = textures.createCanvas(key, width, height)!
  texture.context.putImageData(new ImageData(data, width, height), 0, 0)
  texture.refresh()
  return key
}
