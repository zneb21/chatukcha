import { expect, test } from '@playwright/test'

test('the game opens without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')
  await expect(page.locator('canvas')).toBeVisible()
  expect(errors).toEqual([])
})
