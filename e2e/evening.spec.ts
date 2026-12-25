import { expect, test, type Page } from '@playwright/test'
import { waitForScene, smallWindow } from './helpers'

interface Hooks {
  time(): string
  refined(): boolean
  renderInfo(): { calls: number; frame: number; geometries: number; textures: number }
}
const info = (page: Page) => page.evaluate(() => (window as unknown as { __scene: Hooks }).__scene.renderInfo())
const time = (page: Page) => page.evaluate(() => (window as unknown as { __scene: Hooks }).__scene.time())
const evening = (page: Page) => page.getByRole('button', { name: 'Evening light' })

test('the evening switch works on the building, and stays on inside a flat', async ({ page }) => {
  await page.goto('/flat/7C')
  await waitForScene(page)
  expect(await time(page)).toBe('day')
  await expect(evening(page)).toHaveAttribute('aria-pressed', 'false')
  const box = (await evening(page).boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)

  await evening(page).click()
  await expect(evening(page)).toHaveAttribute('aria-pressed', 'true')
  await waitForScene(page)
  expect(await time(page)).toBe('evening')
  expect((await info(page)).calls).toBeLessThan(150)

  await page.getByRole('link', { name: 'See inside' }).click()
  await waitForScene(page)
  expect(await time(page)).toBe('evening')
  await expect(evening(page)).toHaveAttribute('aria-pressed', 'true')
})

test('switching day and evening in walk mode uses no extra memory', async ({ page }) => {
  await smallWindow(page)
  await page.goto('/flat/7C/walk')
  await waitForScene(page)
  const press = async () => {
    await evening(page).click()
    await waitForScene(page)
  }
  await press()
  expect((await info(page)).calls).toBeLessThan(150)
  await press()
  const before = await info(page)
  for (let i = 0; i < 4; i++) await press()
  const after = await info(page)
  expect(after.geometries).toBe(before.geometries)
  expect(after.textures).toBe(before.textures)
})

test('the 2D plan has no evening switch', async ({ page }) => {
  await page.goto('/flat/7C/plan')
  await expect(page.getByRole('img', { name: /Floor plan of flat 7C/ })).toBeVisible()
  await expect(evening(page)).toHaveCount(0)
})

test('full quality stops drawing once the picture is finished, by day and in the evening', async ({ page }) => {
  const frame = () => page.evaluate(() => (window as unknown as { __scene: Hooks }).__scene.renderInfo().frame)
  const finished = () => page.waitForFunction(() => (window as unknown as { __scene: Hooks }).__scene.refined(), null, { timeout: 40_000 })
  await page.setViewportSize({ width: 420, height: 420 })
  await page.goto('/flat/7C/inside?quality=full&still=3')
  await waitForScene(page)
  for (const button of [null, 'Evening light']) {
    if (button) await page.getByRole('button', { name: button }).click()
    await page.waitForTimeout(300)
    await finished()
    await page.waitForTimeout(500)
    const before = await frame()
    await page.waitForTimeout(1500)
    expect(await frame()).toBe(before)
  }
})
