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
  const offsetY = y - scene.view.top
  const fit = () => {
    const canvas = scene.game.canvas.getBoundingClientRect()
    const k = canvas.width / scene.view.width
    Object.assign(box.style, { left: `${canvas.left + (x - scene.view.left) * k}px`, top: `${canvas.top + offsetY * k}px`, width: `${width * k}px`, height: `${26 * k}px`, fontSize: `${20 * k}px` })
  }
  fit()
  const resized = () => requestAnimationFrame(fit)
  scene.scale.on('resize', resized)
  window.addEventListener('resize', resized)
  scene.events.once('shutdown', () => {
    scene.scale.off('resize', resized)
    window.removeEventListener('resize', resized)
  })
  // Only letters that the game's own fonts can draw. Others lose their accent, or are left out.
  box.addEventListener('input', () => {
    const clean = box.value.replace(/[^\wÑñ '"&!?.,:;()+*/%=<>-]/gu, (c) => c.normalize('NFD').replace(/\W/g, ''))
    if (clean !== box.value) box.value = clean
  })
  box.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Enter') box.blur()
  })
  scene.events.once('shutdown', () => box.remove())
  return box
}
