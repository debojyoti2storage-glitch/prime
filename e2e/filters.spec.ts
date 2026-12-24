import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { waitForScene } from './helpers'

interface Flat {
  type: string
  floor: number
  facing: string
  carpetArea: number | null
  status: string
}
const file = JSON.parse(readFileSync('data/units.json', 'utf8')) as { units: Flat[] }
const flats = file.units
const count = (test: (u: (typeof flats)[number]) => boolean) => flats.filter(test).length

const rows = (page: Page) => page.locator('table.flats tbody tr')

/** On a phone the filters are folded away behind "Filters". */
async function openList(page: Page) {
  await page.goto('/list')
  await expect(rows(page)).toHaveCount(flats.length)
  const fold = page.locator('summary', { hasText: 'Filters' })
  if (await fold.isVisible()) await fold.click()
}

test('list: type, availability and clear', async ({ page }) => {
  await openList(page)
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
  await page.getByLabel('Type', { exact: true }).selectOption({ label: '3 BHK' })
  await expect(rows(page)).toHaveCount(count((u) => u.type === '3BHK'))
  await page.getByLabel('Available only').check()
  const both = count((u) => u.type === '3BHK' && u.status === 'available')
  await expect(rows(page)).toHaveCount(both)
  await expect(page.getByText(`Showing ${both} of ${flats.length} flats`)).toBeVisible()
  await page.getByLabel('Type', { exact: true }).selectOption({ label: '1 BHK' })
  await expect(rows(page)).toHaveCount(count((u) => u.type === '1BHK' && u.status === 'available'))
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(rows(page)).toHaveCount(flats.length)
  await expect(page.getByLabel('Type', { exact: true })).toBeFocused()
})

test('list: floor range never crosses', async ({ page }) => {
  await openList(page)
  await page.getByLabel('Lowest floor').selectOption('9')
  await expect(rows(page)).toHaveCount(count((u) => u.floor >= 9))
  await page.getByLabel('Highest floor').selectOption('4')
  await expect(page.getByLabel('Lowest floor')).toHaveValue('4')
  await expect(rows(page)).toHaveCount(count((u) => u.floor === 4))
})

test('list: facing', async ({ page }) => {
  await openList(page)
  // Only the directions that occur, plus "any".
  await expect(page.getByLabel('Facing').locator('option')).toHaveCount(new Set(flats.map((u) => u.facing)).size + 1)
  await page.getByLabel('Facing').selectOption({ label: 'North-east' })
  await expect(rows(page)).toHaveCount(count((u) => u.facing === 'NE'))
})

test('list: search works together with the filters, and an empty result can be reset', async ({ page }) => {
  await openList(page)
  await page.getByLabel('Type', { exact: true }).selectOption({ label: '3 BHK' })
  await page.getByRole('searchbox').fill('floor 5')
  await expect(rows(page)).toHaveCount(4)
  await page.getByRole('searchbox').fill('7C')
  await expect(page.getByText(/^No flats match/)).toBeVisible()
  await page.getByRole('button', { name: 'Clear search and filters' }).click()
  await expect(rows(page)).toHaveCount(flats.length)
  await expect(page.getByRole('searchbox')).toHaveValue('')
})

test('list: a flat can be saved from its row, and the filters survive a visit to the shortlist', async ({ page }) => {
  await openList(page)
  await page.getByLabel('Type', { exact: true }).selectOption({ label: '2 BHK' })
  const save = page.getByRole('button', { name: 'Save flat 7C' })
  await save.click()
  await expect(save).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Shortlist, 1 flat' }).click()
  await expect(page).toHaveURL(/\/shortlist/)
  await page.goBack()
  await expect(rows(page)).toHaveCount(count((u) => u.type === '2BHK'))
})

test('list: the main facts fit a phone, and every control is easy to tap', async ({ page }) => {
  await openList(page)
  const width = page.viewportSize()!.width
  for (const name of ['Flat', 'Type', 'Price', 'Status']) {
    const box = (await page.getByRole('columnheader', { name, exact: true }).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(width)
  }
  const form = page.getByRole('search')
  for (const el of await form.locator('select, input[type=search], label:has(input[type=checkbox])').all()) {
    expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
})

test('3D view: a filter marks the flats that do not match', async ({ page }) => {
  await page.goto('/')
  await waitForScene(page)
  const button = page.getByRole('button', { name: /^Filter/ })
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await page.getByLabel('Type', { exact: true }).selectOption({ label: '3 BHK' })
  const n = count((u) => u.type === '3BHK')
  await expect(page.getByText(`${n} flats match`, { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toBeFocused()
  await page.getByRole('link', { name: 'Floor 7', exact: true }).click()
  await waitForScene(page)
  await expect(page.getByRole('button', { name: /^Flat 7B, 2BHK, .*, does not match your filters$/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Flat 7A, 3BHK, (Available|On hold|Sold)$/ })).toBeVisible()
  await expect(page.getByText('4 of 8 match your filters')).toBeVisible()
})

test('the building shows its real paint, and availability at the press of a button', async ({ page }) => {
  await page.goto('/')
  await waitForScene(page)
  const button = page.getByRole('button', { name: 'Show available flats' })
  await expect(page.getByRole('list', { name: 'Status colours' })).toBeHidden()
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('list', { name: 'Status colours' })).toBeVisible()
  await button.click()
  await expect(page.getByRole('list', { name: 'Status colours' })).toBeHidden()
  // A floor is always coloured, so the key is there without asking.
  await page.goto('/floor/7')
  await expect(page.getByRole('list', { name: 'Status colours' })).toBeVisible()
  await expect(button).toHaveCount(0)
})
