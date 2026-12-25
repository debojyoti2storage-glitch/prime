import { expect, test, type Page } from '@playwright/test'
import { waitForScene, smallWindow } from './helpers'

const compass = (page: Page) => page.getByRole('img', { name: /^Compass: / })
/** Degrees that the needle is turned: 0 when north is straight ahead. */
const turned = async (page: Page) => Number(/^rotate\((-?[\d.]+)\)$/.exec((await compass(page).locator('svg > .compass__needle').getAttribute('transform')) ?? '')?.[1])
/** Degrees between two directions, the short way round: 359 and 1 are 2 apart. */
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

async function drag(page: Page) {
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width * 0.5, height * 0.55)
  await page.mouse.down()
  await page.mouse.move(width * 0.5 + 130, height * 0.55, { steps: 5 })
  await page.mouse.up()
}

for (const [name, path] of [['the building', '/'], ['a flat from above', '/flat/7C/inside'], ['a walk', '/flat/7C/walk']] as const) {
  test(`the needle turns with ${name}`, async ({ page }) => {
    await smallWindow(page)
    await page.goto(path)
    await waitForScene(page)
    await expect(compass(page)).toBeVisible()
    const before = await turned(page)
    await drag(page)
    await expect.poll(async () => apart(await turned(page), before)).toBeGreaterThan(8)
  })
}

test('from the road you look north-west, and the plan has its own compass', async ({ page }) => {
  await page.goto('/')
  await waitForScene(page)
  // Our road side faces 130 degrees; the camera stands a little to its right.
  await expect(compass(page)).toHaveAccessibleName(/looking (north-west|west)$/)
  await page.goto('/flat/7C/plan')
  await expect(compass(page)).toHaveAccessibleName('Compass: the top of the plan is north-west')
  // North is then up and to the right.
  expect(await turned(page)).toBe(-310)
})

for (const path of ['/', '/flat/7C', '/flat/7C/walk?furnished=no', '/flat/7C/plan']) {
  test(`the compass covers no other control on ${path}`, async ({ page }) => {
    await page.goto(path)
    if (!path.endsWith('plan')) await waitForScene(page)
    // Dragging across it still turns the 3D view.
    await expect(compass(page)).toHaveCSS('pointer-events', 'none')
    const c = (await compass(page).boundingBox())!
    const others = page.locator('.brand, .topbar .btn, .choose__row .btn, .hint, .floors, .panel, .views, .furnish__switch, .furnish__note, .walk__map, .plan-page__sheet')
    for (const other of await others.all()) {
      const o = await other.boundingBox()
      if (!o) continue
      const clear = c.x + c.width <= o.x || o.x + o.width <= c.x || c.y + c.height <= o.y || o.y + o.height <= c.y
      expect(clear, (await other.getAttribute('class')) ?? '').toBe(true)
    }
  })
}
