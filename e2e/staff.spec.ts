import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { bookingScript, fakeGoogle } from '../tests/fakeGoogle'
import { waitForScene } from './helpers'

// The password is not in the project, so elsewhere than on the owner's computer these tests are skipped.
const FILE = 'private/staff.json'
const secret = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as { password: string }) : null
test.skip(!secret, `${FILE} is not here`)

/** Bookings have a password of their own; this one exists only in these tests. */
const BOOKING = 'only for tests'

const RUPEES = /₹ [1-9][\d.]* lakh/

/** Answers for Google with the real booking script. Give the same one to two pages and they share a list. */
function bookingList(password = BOOKING) {
  const script = bookingScript(fakeGoogle().env, password, { '7F': 'Open', '7C': 'Booked' })
  return (page: Page) =>
    page.route('https://bookings.test/exec', (route) => {
      const body = route.request().postData()
      return route.fulfill({
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: body ? script.doPost({ postData: { contents: body } }) : script.doGet(),
      })
    })
}

const row = (page: Page, id: string) => page.locator('table.flats tbody tr', { has: page.getByRole('link', { name: `Flat ${id}`, exact: true }) })

async function signIn(page: Page, password = secret!.password) {
  await page.getByRole('button', { name: /^(🔒 )?Staff: / }).click()
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Unlock' }).click()
}

async function giveBookingPassword(page: Page, password = BOOKING) {
  await page.getByLabel('Booking password').fill(password)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
}

test('a customer sees no price anywhere, and nothing to change', async ({ page }) => {
  await bookingList()(page)
  for (const path of ['/list', '/flat/7F?no3d', '/compare?flats=7F,7C']) {
    await page.goto(path)
    await expect(page.locator('.price-hidden').first()).toBeVisible()
    await expect(page.locator('.price-hidden__blur').first()).toHaveCSS('filter', 'blur(6px)')
    expect(await page.locator('body').innerText()).not.toMatch(RUPEES)
    await expect(page.getByRole('button', { name: 'Booked', exact: true })).toHaveCount(0)
  }
  await page.goto('/list')
  await expect(page.getByLabel('Highest price')).toHaveCount(0)
})

test('the password shows prices on every page until they are locked again', async ({ page }) => {
  await bookingList()(page)
  await page.goto('/list')
  await signIn(page, 'wrong')
  await expect(page.getByRole('alert')).toContainText('not right')
  await page.getByLabel('Password').fill(secret!.password)
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(row(page, '7F')).toContainText(RUPEES)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.getByRole('button', { name: 'Lock again' }).click()
  await expect(row(page, '7F')).not.toContainText(RUPEES)
  await signIn(page)
  await expect(row(page, '7F')).toContainText(RUPEES)
  await page.reload()
  await expect(row(page, '7F')).toContainText('Ask us for the price')
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain(secret!.password)
})

test('staff mark a flat as booked in the list, and a customer sees it', async ({ page, context }) => {
  const list = bookingList()
  await list(page)
  await page.goto('/list')
  await signIn(page)
  const flat = row(page, '7F')
  // Name, price and both buttons side by side, also on a phone: otherwise the wrong flat is soon marked.
  const parts = [flat.getByRole('link'), flat.locator('.flats__price'), flat.getByRole('button', { name: 'Open' }), flat.getByRole('button', { name: 'Booked' })]
  for (const part of parts) {
    const box = (await part.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
  await flat.getByRole('button', { name: 'Booked' }).click()
  await expect(page.getByRole('dialog', { name: 'Mark flat 7F as booked' })).toBeVisible()
  await giveBookingPassword(page)
  await expect(flat).toContainText('Saved for everyone')
  await expect(flat.locator('.status-badge')).toContainText('Sold')

  const customer = await context.newPage()
  await list(customer)
  await customer.goto('/list')
  await expect(row(customer, '7F').locator('.status-badge')).toContainText('Sold')
  await customer.close()

  // Asked once: the second change needs no password.
  await flat.getByRole('button', { name: 'Open' }).click()
  await expect(flat.locator('.status-badge')).toContainText('Available')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Locking forgets both passwords.
  await page.getByRole('button', { name: 'Lock again' }).click()
  await signIn(page)
  await flat.getByRole('button', { name: 'Booked' }).click()
  await expect(page.getByLabel('Booking password')).toHaveValue('')
})

test('staff open and book a flat from its details', async ({ page }) => {
  await bookingList()(page)
  await page.goto('/flat/7C?no3d')
  await expect(page.locator('.flat-details .status-badge').first()).toContainText('Sold')
  await signIn(page)
  const panel = page.getByRole('region', { name: 'For our staff' })
  await panel.getByRole('button', { name: 'Open' }).click()
  await giveBookingPassword(page)
  await expect(panel).toContainText('Saved for everyone')
  await expect(page.locator('.flat-details .status-badge').first()).toContainText('Available')
  await expect(page.locator('.flat-details .price')).toContainText(RUPEES)
})

test('the price password does not change a booking', async ({ page }) => {
  await bookingList()(page)
  await page.goto('/list')
  await signIn(page)
  const flat = row(page, '7F')
  await flat.getByRole('button', { name: 'Booked' }).click()
  await giveBookingPassword(page, secret!.password)
  await expect(page.getByRole('alert')).toContainText('not right')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(flat).toContainText('Not saved')
  await expect(flat.locator('.status-badge')).toContainText('Available')

  await flat.getByRole('button', { name: 'Booked' }).click()
  await giveBookingPassword(page)
  await expect(flat).toContainText('Saved for everyone')
})

test('says so when the newest availability cannot be loaded', async ({ page }) => {
  await page.route('https://bookings.test/exec', (route) => route.abort())
  await page.goto('/list')
  await expect(page.getByText('latest availability could not be loaded')).toBeVisible()
})

test('a flat opens in 3D after prices and statuses have come in', async ({ page }) => {
  await bookingList()(page)
  await page.goto('/list')
  await signIn(page)
  await expect(row(page, '7F')).toContainText(RUPEES)
  await row(page, '7F').getByRole('link').click()
  await page.getByRole('link', { name: 'See inside' }).click()
  await expect(page).toHaveURL(/\/flat\/7F\/inside$/)
  await waitForScene(page)
  await expect(page.getByRole('list', { name: 'Rooms in flat 7F' }).getByRole('listitem')).toHaveCount(7)
})
