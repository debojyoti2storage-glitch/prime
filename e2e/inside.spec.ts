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

const furnishing = (page: Page, name: 'Furnished' | 'Unfurnished') => page.getByRole('group', { name: 'Show the rooms' }).getByRole('button', { name, exact: true })

test('furnished or unfurnished: kept between views and flats, and in the address', async ({ page }) => {
  await page.goto('/flat/7C/plan')
  await expect(furnishing(page, 'Furnished')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('img', { name: 'Floor plan of flat 7C, 2 BHK' })).toBeVisible()
  const pieces = page.locator('.plan__item')
  const full = await pieces.count()
  await furnishing(page, 'Unfurnished').click()
  await expect(page).toHaveURL(/\/flat\/7C\/plan\?furnished=no$/)
  await expect(page.getByRole('img', { name: 'Floor plan of flat 7C, 2 BHK, unfurnished' })).toBeVisible()
  expect(await pieces.count()).toBeLessThan(full / 2)
  await expect(page.getByText('Fittings shown are an example; ask us what is included.')).toBeVisible()

  await page.getByRole('link', { name: 'From above' }).click()
  await expect(page).toHaveURL(/\/flat\/7C\/inside\?furnished=no$/)
  await waitForScene(page)
  await expect(furnishing(page, 'Unfurnished')).toHaveAttribute('aria-pressed', 'true')

  await furnishing(page, 'Furnished').click()
  await expect(page).toHaveURL(/\/flat\/7C\/inside$/)
  await expect(page.getByText('Fittings shown are an example')).toHaveCount(0)
})

test('a shared link opens the empty flat, where you can walk through the place of the sofa', async ({ page }) => {
  await page.goto('/flat/7A/walk?furnished=no')
  await waitForScene(page)
  await expect(furnishing(page, 'Unfurnished')).toHaveAttribute('aria-pressed', 'true')
  // The middle of the sofa in the plan data of the 3 BHK, tapped on the small map.
  const map = page.getByRole('img', { name: /Map of flat 7A/ })
  const spot = await map.evaluate((svg) => {
    const p = new DOMPoint(1130, 365).matrixTransform((svg as unknown as SVGSVGElement).getScreenCTM()!)
    return { x: p.x, y: p.y }
  })
  await page.mouse.click(spot.x, spot.y)
  await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(11.1)
  // The sofa comes back: nobody may be left standing in it.
  await furnishing(page, 'Furnished').click()
  await waitForScene(page)
  const beside = await pose(page)
  expect(beside.x).toBeLessThanOrEqual(10.875 - 0.2 + 0.03)
  expect(beside.room).toBe('living')
})

test('switching the furniture keeps the camera and gives memory back', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 })
  await page.goto('/flat/7B/inside')
  await waitForScene(page)
  const seen = () =>
    page.evaluate(() => {
      const s = (window as unknown as { __scene: Hooks & { state(): { camera: { position: { toArray(): number[] } } } } }).__scene
      const { geometries, textures } = s.renderInfo()
      return { geometries, textures, camera: s.state().camera.position.toArray().map((v) => v.toFixed(3)) }
    })
  const press = async (name: 'Furnished' | 'Unfurnished') => {
    await furnishing(page, name).click()
    await waitForScene(page)
  }
  await press('Unfurnished')
  await press('Furnished')
  const before = await seen()
  for (let i = 0; i < 3; i++) {
    await press('Unfurnished')
    expect((await seen()).camera).toEqual(before.camera)
    await press('Furnished')
  }
  expect(await seen()).toEqual(before)
})

test('the furniture switch covers no other control', async ({ page }) => {
  await page.goto('/flat/7C/walk?furnished=no')
  await waitForScene(page)
  const box = (await furnishing(page, 'Unfurnished').boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(44)
  for (const other of [page.getByRole('navigation', { name: 'Ways to see the flat' }), page.getByRole('button', { name: 'Evening light' }), page.locator('.walk__map'), page.locator('.walk__rooms')]) {
    const o = (await other.boundingBox())!
    const apart = box.x + box.width <= o.x || o.x + o.width <= box.x || box.y + box.height <= o.y || o.y + o.height <= box.y
    expect(apart).toBe(true)
  }
})
