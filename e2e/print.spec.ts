import { expect, test, type Page } from '@playwright/test'
import { waitForScene } from './helpers'

/** Counts calls of window.print, which would otherwise open the system's own window. */
async function countPrints(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { prints: number }
    w.prints = 0
    window.print = () => void w.prints++
  })
  return () => page.evaluate(() => (window as unknown as { prints: number }).prints)
}
const pagesIn = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length
const flats = (page: Page, mark: string) => page.locator(`.floor-plan__flat--${mark}`).evaluateAll((all) => all.map((el) => el.getAttribute('data-flat')))

test('print a 2 BHK from its details: four pages, the other 2 BHKs of the floor grey', async ({ page }) => {
  const prints = await countPrints(page)
  await page.goto('/flat/7C?no3d')
  await page.getByRole('button', { name: 'Print flat 7C' }).click()
  await expect.poll(prints).toBe(1)
  expect(await flats(page, 'this')).toEqual(['7C'])
  expect(await flats(page, 'same')).toEqual(['7B', '7F', '7G'])
  expect(await flats(page, 'other')).toEqual(['7A', '7D', '7E', '7H'])
  // Walls inside every flat, and both staircases and lifts marked.
  for (const flat of await page.locator('.floor-plan__flat').all()) expect(await flat.locator('.floor-plan__wall').count()).toBeGreaterThan(15)
  expect(await page.locator('.floor-plan__mark').evaluateAll((all) => all.map((el) => el.textContent))).toEqual(['Stairs 1', 'Stairs 2', 'Lift 1', 'Lift 2'])

  // Nothing of it shows on the screen; on paper there is nothing else.
  await expect(page.locator('.print')).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.print__page')).toHaveCount(4)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['2D plan', 'From above, furnished (example furniture)', 'From above, unfurnished', 'Where it is on the 7th floor'])
  await expect(page.locator('#root')).toBeHidden()
  for (const img of await page.locator('.print img').all()) expect(await img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(900)
  await expect(page.locator('.print')).toContainText('WBRERA registration')
  await expect(page.locator('.print')).not.toContainText('₹')
  // The page number stands at the right edge, apart from the address. Measured at the width of A4, as on paper.
  await page.setViewportSize({ width: 1047, height: 720 })
  const [address, number] = await Promise.all([0, 1].map((i) => page.locator('.print__end').first().locator('span').nth(i).boundingBox()))
  expect(number!.x).toBeGreaterThan(address!.x + address!.width + 5)
  await page.emulateMedia({ media: null })
  expect(pagesIn(await page.pdf({ preferCSSPageSize: true, printBackground: true }))).toBe(4)

  await page.getByRole('button', { name: 'Print flat 7C' }).click()
  expect(await prints()).toBe(2)
})

test('a divided flat has no print, and is not grey among the 2 BHKs of its floor', async ({ page }) => {
  const prints = await countPrints(page)
  await page.goto('/flat/1F1?no3d')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Flat 1F1')
  await expect(page.getByRole('button', { name: /^Print/ })).toHaveCount(0)
  await page.goto('/flat/1B?no3d')
  await page.getByRole('button', { name: 'Print flat 1B' }).click()
  await expect.poll(prints).toBe(1)
  expect(await flats(page, 'same')).toEqual(['1C', '1G'])
  expect(await flats(page, 'other')).toContain('1F1 + 1F2')
  await expect(page.locator('[data-flat="1F1 + 1F2"] .floor-plan__wall')).toHaveCount(0)
})

test('the view from above has the print icon beside the name of the flat, and stays as it was', async ({ page }) => {
  const prints = await countPrints(page)
  await page.goto('/flat/7A/inside')
  await waitForScene(page)
  const button = page.getByRole('button', { name: 'Print flat 7A' })
  const [name, icon] = [(await page.getByRole('link', { name: /details of flat 7A/ }).boundingBox())!, (await button.boundingBox())!]
  expect(icon.x - (name.x + name.width)).toBeLessThan(20)
  expect(Math.abs(icon.y - name.y)).toBeLessThan(20)
  await button.click()
  await expect.poll(prints).toBe(1)
  expect(await flats(page, 'same')).toEqual(['7D', '7E', '7H'])
  await expect(page.getByRole('list', { name: 'Rooms in flat 7A' })).toBeVisible()
})

test('says so when the pages cannot be loaded', async ({ page }) => {
  const prints = await countPrints(page)
  await page.route('**/print/*.webp', (route) => route.abort())
  await page.goto('/flat/7C?no3d')
  await page.getByRole('button', { name: 'Print flat 7C' }).click()
  await expect(page.getByText('The pages could not be loaded. Please try again.')).toBeVisible()
  expect(await prints()).toBe(0)
})
