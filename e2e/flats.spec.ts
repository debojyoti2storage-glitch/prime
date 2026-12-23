import { expect, test } from '@playwright/test'
import { flatScreenPos, waitForScene } from './helpers'

test('open a flat by tapping it in the 3D building', async ({ page }) => {
  await page.goto('/')
  await waitForScene(page)
  const pos = await flatScreenPos(page, '10E')
  await page.mouse.click(pos.x, pos.y)
  await expect(page).toHaveURL(/\/flat\/10E$/)
  await expect(page.getByRole('heading', { name: /Flat 10E/ })).toBeVisible()
})

test('open a flat from the list', async ({ page }) => {
  await page.goto('/list')
  await page.getByRole('link', { name: 'Flat 7C', exact: true }).click()
  await expect(page).toHaveURL(/\/flat\/7C$/)
  await expect(page.getByRole('heading', { name: /Flat 7C/ })).toBeVisible()
  await expect(page.getByText('7th floor')).toBeVisible()
})

test('open /flat/7C directly', async ({ page }) => {
  await page.goto('/flat/7C')
  await expect(page.getByRole('heading', { name: /Flat 7C/ })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Details of flat 7C' })).toContainText('Carpet area')
  await waitForScene(page)
  await expect(page.getByRole('button', { name: /^Flat 7C, 2BHK/ })).toBeVisible()
})

test('older addresses such as /flat/703 still open the right flat', async ({ page }) => {
  await page.goto('/flat/703?no3d')
  await expect(page).toHaveURL(/\/flat\/7C\?no3d$/)
  await expect(page.getByRole('heading', { level: 1, name: /Flat 7C/ })).toBeVisible()
})

test('floor view shows all eight flats with status', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Floor 7', exact: true }).click()
  await expect(page).toHaveURL(/\/floor\/7$/)
  await expect(page.getByRole('heading', { name: 'Floor 7' })).toBeVisible()
  await waitForScene(page)
  await expect(page.getByRole('button', { name: /^Flat 7[A-H], [23]BHK, (Available|On hold|Sold)$/ })).toHaveCount(8)
})

test('the 3D scene stays alive between building, floor and flat', async ({ page }) => {
  await page.goto('/')
  await waitForScene(page)
  await page.locator('canvas').evaluate((c) => c.setAttribute('data-same', 'yes'))
  await page.getByRole('link', { name: 'Floor 7', exact: true }).click()
  await page.getByRole('button', { name: /^Flat 7E, 3BHK/ }).click()
  await expect(page).toHaveURL(/\/flat\/7E$/)
  await expect(page.locator('canvas[data-same="yes"]')).toHaveCount(1)
})

test('on a short laptop screen the floor buttons stay clear of the others', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'phones have the floors along the bottom')
  await page.setViewportSize({ width: 1280, height: 600 })
  await page.goto('/floor/7')
  const floors = (await page.getByRole('navigation', { name: 'Choose a floor' }).boundingBox())!
  const list = (await page.getByRole('link', { name: 'List of all flats' }).boundingBox())!
  expect(floors.y).toBeGreaterThan(list.y + list.height)
  expect(floors.y + floors.height).toBeLessThanOrEqual(600)
  const button = (await page.getByRole('link', { name: 'Floor 11', exact: true }).boundingBox())!
  expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44)
})

test('list search narrows the table', async ({ page }) => {
  await page.goto('/list')
  await expect(page.locator('table.flats tbody tr')).toHaveCount(89)
  await page.getByRole('searchbox').fill('7C')
  await expect(page.locator('table.flats tbody tr')).toHaveCount(1)
  await page.getByRole('searchbox').fill('3BHK floor 2')
  await expect(page.locator('table.flats tbody tr')).toHaveCount(4)
})

test('without WebGL the site opens the list, and flat links still work', async ({ page }) => {
  await page.goto('/?no3d')
  await expect(page).toHaveURL(/\/list\?no3d=1$/)
  await expect(page.getByText(/can.t show the 3D view/)).toBeVisible()
  await page.goto('/flat/7C?no3d')
  await expect(page.getByRole('heading', { level: 1, name: /Flat 7C/ })).toBeVisible()
})

test('footer shows the RERA line', async ({ page }) => {
  await page.goto('/list')
  await expect(page.getByText('WBRERA registration:')).toBeVisible()
  await expect(page.getByRole('link', { name: 'rera.wb.gov.in' })).toBeVisible()
})
