import { expect, test, type Page } from '@playwright/test'

const KEY = 'shyam-residency-2b.shortlist'

/** Opens a page with these flats already saved in the browser. */
async function openWithSaved(page: Page, flats: string, path = '/shortlist') {
  await page.goto('/shortlist')
  await page.evaluate(([key, value]) => localStorage.setItem(key!, value!), [KEY, flats])
  await page.goto(path)
}

const card = (page: Page, id: string) => page.getByRole('listitem').filter({ has: page.getByRole('link', { name: `Flat ${id}`, exact: true }) })

/** The cells of one row of the comparison, found by its row header. */
const row = (page: Page, name: RegExp) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) }).getByRole('cell')

test('save a flat while inside it, and it stays on the shortlist', async ({ page }) => {
  await page.goto('/flat/7A/plan?no3d')
  const heart = page.getByRole('button', { name: 'Save flat 7A' })
  await expect(heart).toHaveAttribute('aria-pressed', 'false')
  await expect(heart).toContainText('♡')
  await heart.click()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  await expect(heart).toContainText('♥')
  const box = (await heart.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)

  await page.goto('/shortlist')
  await expect(card(page, '7A')).toContainText('3 BHK')
  await expect(card(page, '7A')).toContainText('Carpet area')
})

test('empty shortlist points to the 3D view and the list', async ({ page }) => {
  await page.goto('/shortlist')
  const main = page.getByRole('main')
  await expect(main.getByText(/not saved any flats/)).toBeVisible()
  await expect(main.getByRole('link', { name: /3D view/ }).first()).toHaveAttribute('href', '/')
  await expect(main.getByRole('link', { name: /list/i }).first()).toHaveAttribute('href', '/list')
})

test('shortlist ticks the first three, stops at three, and opens the comparison', async ({ page }) => {
  await openWithSaved(page, '7A,8C,8A,9B')
  await expect(page.getByText(/Saved in this browser only/)).toBeVisible()
  const box = (id: string) => page.getByRole('checkbox', { name: `Compare flat ${id}` })
  await expect(box('7A')).toBeChecked()
  await expect(box('8C')).toBeChecked()
  await expect(box('8A')).toBeChecked()
  await expect(box('9B')).toBeDisabled()
  await expect(page.getByText(/up to three flats/)).toBeVisible()

  await box('8C').uncheck()
  await expect(box('9B')).toBeEnabled()
  await expect(page.getByRole('link', { name: 'Compare 2 flats' })).toBeVisible()
  await box('9B').check()
  await expect(page.getByRole('link', { name: 'Enquire about these flats' })).toHaveAttribute('href', '/enquire?flats=7A,8C,8A,9B')
  await page.getByRole('link', { name: 'Compare 3 flats' }).click()
  await expect(page).toHaveURL(/\/compare\?flats=7A,8A,9B$/)
  await expect(page.getByRole('columnheader', { name: /Flat 9B/ })).toBeVisible()
})

test('comparing needs two flats, and the page says so', async ({ page }) => {
  await openWithSaved(page, '7A')
  await expect(page.getByRole('button', { name: /^Compare/ })).toBeDisabled()
  await expect(page.getByText(/Save one more flat to compare/)).toBeVisible()
  await openWithSaved(page, '7A,8C')
  await page.getByRole('checkbox', { name: 'Compare flat 7A' }).uncheck()
  await expect(page.getByRole('button', { name: /^Compare/ })).toBeDisabled()
  await expect(page.getByText(/Tick at least two flats/)).toBeVisible()
})

test('take a flat off, clear the shortlist, and undo', async ({ page }) => {
  await openWithSaved(page, '7A,8C,8A')
  await card(page, '8C').getByRole('button', { name: 'Save flat 8C' }).click()
  await expect(card(page, '8C')).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear shortlist' }).click()
  await expect(page.getByText(/not saved any flats/)).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(card(page, '7A')).toBeVisible()
  await expect(card(page, '8A')).toBeVisible()
})

test('a sold flat on the shortlist is called sold', async ({ page }) => {
  await openWithSaved(page, '1F1,7C')
  await expect(card(page, '7C')).toContainText('This flat has been sold')
  await expect(card(page, '1F1')).toContainText('Price on request')
  await expect(card(page, '1F1')).toContainText('To be confirmed')
})

test('the shortlist follows changes made in another tab', async ({ page, context }) => {
  await openWithSaved(page, '7A')
  const other = await context.newPage()
  await other.goto('/flat/8C/plan?no3d')
  await other.getByRole('button', { name: 'Save flat 8C' }).click()
  await expect(card(page, '8C')).toBeVisible()
  await expect(card(page, '7A')).toBeVisible()
  await other.close()
})

test('comparison lines the rooms up by name', async ({ page }) => {
  await page.goto('/compare?flats=7C,7A')
  await expect(page.getByRole('img', { name: /Floor plan of flat/ })).toHaveCount(2)
  await expect(row(page, /^Status/)).toHaveText([/Sold/, /Available/])
  await expect(row(page, /^Carpet area/)).toHaveText([/576 sq ft/, /777 sq ft/])
  await expect(row(page, /not in carpet area/)).toHaveText([/40 sq ft/, /47 sq ft/])
  await expect(row(page, /^Bedrooms/)).toHaveText(['2', '3'])
  await expect(row(page, /^Bedroom 3/)).toHaveText([/^-/, /9′ 6″ × 10′ 0″/])
  await expect(page.getByRole('link', { name: 'See inside flat 7A' })).toHaveAttribute('href', '/flat/7A/inside')
  await expect(page.getByRole('link', { name: 'Enquire about flat 7A' })).toHaveAttribute('href', '/enquire?flats=7A')
})

test('a divided flat shows no drawing, area or price of the undivided one', async ({ page }) => {
  await page.goto('/compare?flats=1F1,1G')
  await expect(page.getByRole('img', { name: /Floor plan of flat/ })).toHaveCount(1)
  await expect(row(page, /^Plan/).first()).toContainText('To be confirmed')
  await expect(row(page, /^Price/).first()).toHaveText('Price on request')
  await expect(row(page, /^Carpet area/).first()).toHaveText('To be confirmed')
  await expect(row(page, /^Kitchen/).first()).toHaveText('To be confirmed')
  // One bedroom is certain in a 1 BHK, so there is no second one to confirm.
  await expect(row(page, /^Bedroom 2/).first()).toHaveText(/^-/)
  await expect(page.getByRole('link', { name: 'See inside flat 1F1' })).toHaveCount(0)
  await page.goto('/compare?flats=1F1,1F2')
  await expect(page.getByRole('columnheader', { name: /Flat 1F2/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /Floor plan of flat/ })).toHaveCount(0)
})

test('remove a flat from the comparison, down to too few', async ({ page }) => {
  await page.goto('/compare?flats=7A,7C,8D')
  await page.getByRole('button', { name: 'Remove flat 7C from the comparison' }).click()
  await expect(page).toHaveURL(/\/compare\?flats=7A,8D$/)
  await expect(page.getByRole('columnheader', { name: /^Flat/ })).toHaveCount(2)
  await page.getByRole('button', { name: 'Remove flat 8D from the comparison' }).click()
  await expect(page.getByText(/at least two flats/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Choose from the list' })).toHaveAttribute('href', '/list')
})

test('a link with too many or unknown flats says what was left out', async ({ page }) => {
  await page.goto('/compare?flats=7A,99Z,7C,8D,8A')
  await expect(page.getByRole('columnheader', { name: /^Flat/ })).toHaveCount(3)
  await expect(page.getByRole('note')).toContainText('first three')
  await expect(page.getByRole('note')).toContainText('not found')
})

test.describe('sharing the comparison', () => {
  test('copies the link when the browser has no share menu', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
    await page.goto('/compare?flats=7a,7C')
    await page.getByRole('button', { name: 'Copy link' }).click()
    await expect(page.getByText('Link copied')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/compare\?flats=7A,7C$/)
  })

  test('shows the link when copying is blocked, and does not claim it was copied', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) }, configurable: true })
    })
    await page.goto('/compare?flats=7A,7C')
    await page.getByRole('button', { name: 'Copy link' }).click()
    await expect(page.getByRole('textbox', { name: /Link to this comparison/ })).toHaveValue(/\/compare\?flats=7A,7C$/)
    await expect(page.getByText('Link copied')).toHaveCount(0)
  })

  test('uses the share menu when there is one', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        value: (data: ShareData) => {
          document.title = `shared ${data.url}`
          return Promise.resolve()
        },
        configurable: true,
      })
    })
    await page.goto('/compare?flats=7A,7C')
    await page.getByRole('button', { name: 'Share' }).click()
    await expect(page).toHaveTitle(/shared .*\/compare\?flats=7A,7C$/)
    await expect(page.getByText('Link copied')).toHaveCount(0)
  })
})

test('both pages fit the screen without sideways scrolling of the page', async ({ page }) => {
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await openWithSaved(page, '7A,7C,8D,1F1')
  await expect(card(page, '1F1')).toBeVisible()
  expect(await overflow()).toBeLessThanOrEqual(0)
  await page.goto('/compare?flats=7A,7C,8D')
  await expect(page.getByRole('table')).toBeVisible()
  expect(await overflow()).toBeLessThanOrEqual(0)
})
