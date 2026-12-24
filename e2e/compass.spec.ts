import { expect, test, type Page } from '@playwright/test'
import { waitForScene } from './helpers'

const compass = (page: Page) => page.getByRole('img', { name: /^Compass: / })
/** Degrees that the dial is turned. */
const turned = async (page: Page) => Number(/rotate\((-?[\d.]+)\)/.exec((await compass(page).locator('svg > g').getAttribute('transform')) ?? '')?.[1])

async function drag(page: Page) {
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width * 0.5, height * 0.55)
  await page.mouse.down()
  await page.mouse.move(width * 0.5 + 130, height * 0.55, { steps: 5 })
  await page.mouse.up()
}

for (const [name, path] of [['the building', '/'], ['a flat from above', '/flat/7C/inside'], ['a walk', '/flat/7C/walk']] as const) {
  test(`the compass turns with ${name}`, async ({ page }) => {
    await page.goto(path)
    await waitForScene(page)
    await expect(compass(page)).toBeVisible()
    const before = await turned(page)
    await drag(page)
    await expect.poll(async () => Math.abs((await turned(page)) - before)).toBeGreaterThan(8)
  })
}

test('from the road you look north-west, and the plan has its own compass', async ({ page }) => {
  await page.goto('/')
  await waitForScene(page)
  // Our road side faces 130 degrees; the camera stands a little to its right.
  await expect(compass(page)).toHaveAccessibleName(/looking (north-west|west)$/)
  await page.goto('/flat/7C/plan')
  await expect(compass(page)).toHaveAccessibleName('Compass: the top of the plan is north-west')
})
