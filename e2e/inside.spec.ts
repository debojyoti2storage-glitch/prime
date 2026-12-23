import { expect, test, type Page } from '@playwright/test'
import { waitForScene } from './helpers'

interface Hooks {
  view: string
  pose(): { x: number; z: number; yaw: number; room: string | null; height: number }
  floorPos(x: number, z: number): { x: number; y: number; visible: boolean }
  renderInfo(): { calls: number; geometries: number; textures: number }
}
const pose = (page: Page) => page.evaluate(() => (window as unknown as { __scene: Hooks }).__scene.pose())
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __scene: Hooks }).__scene.renderInfo().calls)

test('see a flat from above, with room names and sizes', async ({ page }) => {
  await page.goto('/flat/7C')
  await page.getByRole('link', { name: 'See inside' }).click()
  await expect(page).toHaveURL(/\/flat\/7C\/inside$/)
  await waitForScene(page)
  const rooms = page.getByRole('list', { name: 'Rooms in flat 7C' }).getByRole('listitem')
  await expect(rooms).toHaveCount(7)
  await expect(rooms.filter({ hasText: 'Bedroom 1' })).toBeVisible()
  await expect(rooms.filter({ hasText: 'Bedroom 1' })).toContainText('11′ 8″ × 10′ 0″')
  expect(await calls(page)).toBeLessThan(150)
})

test('walk through a flat: eye level, room buttons, balcony', async ({ page }) => {
  await page.goto('/flat/7C/walk')
  await waitForScene(page)
  const start = await pose(page)
  expect(start.room).toBe('living')
  expect(start.height).toBeCloseTo(21 + 1.6, 3)
  expect(await calls(page)).toBeLessThan(150)

  await page.getByRole('button', { name: 'Bedroom 1' }).click()
  await expect.poll(async () => (await pose(page)).room).toBe('bed1')
  await expect(page.getByRole('button', { name: 'Bedroom 1' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Balcony view' }).click()
  await expect.poll(async () => (await pose(page)).room).toBe('verandah')
})

test('walls stop you, however long you walk', async ({ page }) => {
  await page.goto('/flat/7A/walk')
  await waitForScene(page)
  // Backwards from the front door is the corner of the living room, whose walls are at x 11.725 and z 6.6.
  await page.keyboard.down('KeyS')
  await page.waitForTimeout(1500)
  await page.keyboard.up('KeyS')
  const back = await pose(page)
  expect(back.room).toBe('living')
  expect(back.x).toBeLessThanOrEqual(11.725 - 0.2 + 1e-6)
  expect(back.z).toBeLessThanOrEqual(6.6 - 0.2 + 1e-6)
  await page.keyboard.down('KeyW')
  const walked = async () => {
    const p = await pose(page)
    return Math.hypot(p.x - back.x, p.z - back.z)
  }
  await expect.poll(walked).toBeGreaterThan(0.8)
  await page.keyboard.up('KeyW')
  const ahead = await pose(page)
  expect(ahead.room).not.toBeNull()
})

test('tap the small plan to walk to that room', async ({ page }) => {
  await page.goto('/flat/7H/walk')
  await waitForScene(page)
  // Flat H is flat A mirrored, so its first bedroom is at the right of the drawing.
  const map = page.getByRole('img', { name: /Map of flat 7H/ })
  const b = (await map.boundingBox())!
  await page.mouse.click(b.x + b.width * 0.85, b.y + b.height * 0.33)
  await expect.poll(async () => (await pose(page)).room).toBe('bed1')
})

test('switching views gives memory back', async ({ page }) => {
  // The counts do not depend on the window size, and a small one draws faster.
  await page.setViewportSize({ width: 640, height: 480 })
  await page.goto('/flat/7B/walk')
  await waitForScene(page)
  const memory = () =>
    page.evaluate(() => {
      const { geometries, textures } = (window as unknown as { __scene: Hooks }).__scene.renderInfo()
      return { geometries, textures }
    })
  const seen = []
  for (let i = 0; i < 3; i++) {
    await page.getByRole('link', { name: 'From above' }).click()
    await waitForScene(page)
    await page.getByRole('link', { name: 'Walk through' }).click()
    await waitForScene(page)
    seen.push(await memory())
  }
  expect(seen[2]).toEqual(seen[0])
})

test('2D plan shows every room, and works without 3D', async ({ page }) => {
  await page.goto('/flat/7D/plan')
  const plan = page.getByRole('img', { name: 'Floor plan of flat 7D, 3 BHK' })
  await expect(plan).toBeVisible()
  await expect(plan.locator('text')).toHaveCount(8)
  await page.goto('/flat/7D/walk?no3d')
  await expect(plan).toBeVisible()
})
