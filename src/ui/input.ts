import type { StageScene } from '../scenes/stage'

/** A real text box over the canvas, so tablets show their own keyboard. */
export function textBox(scene: StageScene, x: number, y: number, width: number, value: string, max: number): HTMLInputElement {
  const box = document.createElement('input')
  box.value = value
  box.maxLength = max
  box.autocomplete = 'off'
  box.spellcheck = false
  box.className = 'name-box'
  document.body.append(box)
  const fit = () => {
    const canvas = scene.game.canvas.getBoundingClientRect()
    const k = canvas.width / scene.view.width
    Object.assign(box.style, { left: `${canvas.left + (x - scene.view.left) * k}px`, top: `${canvas.top + (y - scene.view.top) * k}px`, width: `${width * k}px`, height: `${26 * k}px`, fontSize: `${14 * k}px` })
  }
  fit()
  box.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Enter') box.blur()
  })
  scene.events.once('shutdown', () => box.remove())
  return box
}
