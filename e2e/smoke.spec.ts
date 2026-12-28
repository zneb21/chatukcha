import { expect, test, type Page } from '@playwright/test'

const scene = (page: Page, name: string) => expect(page.locator('html')).toHaveAttribute('data-scene', name, { timeout: 15_000 })

async function open(page: Page) {
  await page.goto('./')
  await scene(page, 'ready')
  const { width, height } = page.viewportSize()!
  await page.mouse.click(width / 2, height / 2)
  await scene(page, 'check')
}

async function dragCup(page: Page) {
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width * 0.4, height * 0.82)
  await page.mouse.down()
  await page.mouse.move(width * 0.55, height * 0.7, { steps: 6 })
  await page.mouse.move(width * 0.7, height * 0.82, { steps: 6 })
  await page.mouse.up()
}

test('a drink can be served, and the count survives a reload', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await open(page)
  await expect(page.locator('html')).toHaveAttribute('data-served', '0')
  await dragCup(page)
  await expect(page.locator('html')).toHaveAttribute('data-served', '1')
  await page.waitForTimeout(300)
  await open(page)
  await expect(page.locator('html')).toHaveAttribute('data-served', '1')
  expect(errors).toEqual([])
})

test('every art pixel covers a whole number of screen pixels', async ({ page }) => {
  await open(page)
  const ratio = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => (canvas.getBoundingClientRect().width * devicePixelRatio) / canvas.width)
  expect(Math.abs(ratio - Math.round(ratio))).toBeLessThan(0.001)
  expect(ratio).toBeGreaterThanOrEqual(3)
})

test.describe('on a first visit', () => {
  // Later visits are served from the offline copy, which hides a broken connection.
  test.use({ serviceWorkers: 'block' })

  test('a failed download offers another try and then recovers', async ({ page }) => {
    let broken = true
    await page.route('**/counter.png', (route) => (broken ? route.abort() : route.continue()))
    await page.goto('./')
    await page.waitForTimeout(2500)
    await expect(page.locator('html')).not.toHaveAttribute('data-scene', 'ready')
    broken = false
    const { width, height } = page.viewportSize()!
    await page.mouse.click(width / 2, height * 0.86)
    await scene(page, 'ready')
  })
})
