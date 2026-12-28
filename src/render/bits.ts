import type Phaser from 'phaser'
import { shade } from './palette'
import { Pixels } from './pixels'
import { upload } from './texture'

export type Bit = 'orange' | 'ice' | 'leaf' | 'pearl'

const PAINT: Record<Bit, { size: number; paint: (p: Pixels) => void }> = {
  orange: {
    size: 39,
    paint: (p) => {
      for (let y = 0; y < 39; y++)
        for (let x = 0; x < 39; x++) {
          const [dx, dy] = [x - 19, y - 19]
          const d = Math.hypot(dx, dy)
          if (d > 19) continue
          // Eight segments between white skins, inside the pith and the peel.
          const turn = (((Math.atan2(dy, dx) + 0.3) / Math.PI) * 4 + 8) % 1
          const skin = Math.min(turn, 1 - turn) * d * 0.78 < 1 || d < 2.5
          p.set(x, y, d > 16.6 ? shade('mango', dx + dy > 8 ? 1 : 2) : d > 14.4 || skin ? shade('wall', 5) : shade('mango', dx + dy < -9 ? 4 : 3))
        }
    },
  },
  ice: {
    size: 30,
    paint: (p) => {
      // A cube from above its corner: a bright top and two cool sides.
      for (let y = 0; y < 30; y++)
        for (let x = 0; x < 30; x++) {
          const side = Math.abs(x - 14.5)
          if (side > 13.5 || y < side * 0.5 || y > 29 - side * 0.5) continue
          const top = y < 15 - side * 0.5
          const edge = Math.abs(y - (15 - side * 0.5)) < 1 || (!top && side < 1)
          p.set(x, y, edge ? shade('white', 3) : top ? shade('white', 2) : shade('blue', x < 15 ? 5 : 4))
        }
    },
  },
  leaf: {
    size: 32,
    paint: (p) => {
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          // Along the leaf and across it.
          const [a, b] = [(x + 31 - y) / 62, (x - (31 - y)) / 1.41]
          const wide = Math.sin(Math.PI * Math.min(1, Math.max(0, (a - 0.06) / 0.9))) * 8
          const vein = Math.abs(b) < 0.8
          if (a < 0.06 ? !vein : Math.abs(b) > wide) continue
          const rib = (a * 11 + Math.abs(b) * 0.12) % 1 < 0.17
          p.set(x, y, shade('moss', vein ? 4 : (b < 0 ? 3 : 2) - (rib ? 1 : 0)))
        }
    },
  },
  pearl: {
    size: 17,
    paint: (p) => {
      for (let y = 0; y < 17; y++)
        for (let x = 0; x < 17; x++) {
          const [dx, dy] = [x - 8, y - 8]
          if (Math.hypot(dx, dy) > 8.2) continue
          p.set(x, y, Math.hypot(dx + 3, dy + 3) < 1.8 ? shade('white', 2) : shade('cocoa', dx + dy < -4 ? 2 : dx + dy > 6 ? 0 : 1))
        }
    },
  },
}

/** Good things that float around the glass while the game loads. */
export function bitTexture(scene: Phaser.Scene, kind: Bit) {
  const key = `bit-${kind}`
  if (!scene.textures.exists(key)) {
    const { size, paint } = PAINT[kind]
    const picture = new Pixels(size, size)
    paint(picture)
    upload(scene, key, picture)
  }
  return key
}
