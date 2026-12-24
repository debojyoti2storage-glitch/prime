import { expect, test, type Page } from '@playwright/test'
import { bookingScript, fakeGoogle } from '../tests/fakeGoogle'

/** Every address the page talks to, so a test can show that nothing left the site. */
function watchRequests(page: Page) {
  const seen: { host: string; method: string }[] = []
  page.on('request', (r) => {
    const { host, protocol } = new URL(r.url())
    if (protocol.startsWith('http')) seen.push({ host, method: r.method() })
  })
  return seen
}

// A test must never post a made-up enquiry to a real receiver, even after one is connected.
test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.fallback()))
})

async function fillForm(page: Page) {
  await page.getByLabel('Your name').fill('Test Buyer')
  await page.getByLabel('Phone number', { exact: true }).fill('98300 12345')
  await page.getByRole('checkbox').check()
}

test('an enquiry with a question reaches the sheet, and stays nowhere else', async ({ page }) => {
  const google = fakeGoogle()
  const script = bookingScript(google.env, 'not used', { '7A': 'Open', '7C': 'Booked' })
  await page.route('https://bookings.test/exec', (route) => {
    const body = route.request().postData()
    return route.fulfill({
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: body ? script.doPost({ postData: { contents: body } }) : script.doGet(),
    })
  })
  const seen = watchRequests(page)
  await page.goto('/enquire?flats=7A,7C')
  await expect(page.getByRole('heading', { level: 1, name: 'Enquire about flats 7A and 7C' })).toBeVisible()
  await expect(page.getByText(/Demo/)).toHaveCount(0)
  await fillForm(page)
  await page.getByLabel(/Your question/).fill('Is there a lift?')
  await page.getByRole('button', { name: 'Send enquiry' }).click()

  await expect(page.getByRole('heading', { name: 'Thank you, Test Buyer' })).toBeFocused()
  const rows = google.sheets.get('Enquiries')!
  expect(rows).toHaveLength(2)
  expect(rows[1]!.slice(1)).toEqual(["'Test Buyer", "'+919830012345", "'7A, 7C", "'Is there a lift?", '', '', ''])
  const own = new URL(page.url()).host
  expect([...new Set(seen.map((r) => r.host))].sort()).toEqual([own, 'bookings.test'].sort())
  expect(seen.filter((r) => r.method === 'POST')).toHaveLength(1)
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))
  expect(stored).not.toContain('Test Buyer')
  expect(stored).not.toContain('98300')
})

test('an enquiry that did not arrive is never called sent, and nothing typed is lost', async ({ page }) => {
  await page.goto('/enquire?flats=7A')
  await fillForm(page)
  await page.getByLabel(/Your question/).fill('Is there a lift?')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  const result = page.getByRole('region', { name: 'Not sent' })
  await expect(result).toBeVisible()
  await expect(result.getByRole('link', { name: 'Call +91 84208 00555' })).toHaveAttribute('href', 'tel:+918420800555')
  await expect(page.getByText(/thank you|has been sent/i)).toHaveCount(0)
  await expect(page.getByLabel('Your name')).toHaveValue('Test Buyer')
  await expect(page.getByLabel(/Your question/)).toHaveValue('Is there a lift?')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('a visitor can ask a question from the building and from the list', async ({ page }) => {
  for (const path of ['/list', '/']) {
    await page.goto(path)
    await page.getByRole('link', { name: 'Ask us a question' }).click()
    await expect(page).toHaveURL(/\/enquire$/)
    await expect(page.getByLabel(/Your question/)).toBeVisible()
  }
})

test('missing answers are explained beside each field, and clear once fixed', async ({ page }) => {
  await page.goto('/enquire')
  await page.getByRole('button', { name: 'Send enquiry' }).click()

  const name = page.getByLabel('Your name')
  const phone = page.getByLabel('Phone number', { exact: true })
  const consent = page.getByRole('checkbox')
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(name).toHaveAccessibleDescription('Please enter your name.')
  await expect(phone).toHaveAccessibleDescription(/10-digit mobile number, or/)
  await expect(consent).toHaveAccessibleDescription(/Please tick this/)

  await name.fill('Test Buyer')
  await expect(page.getByText('Please enter your name.')).toHaveCount(0)
  await phone.fill('12345')
  await expect(phone).toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await expect(phone).toBeFocused()
  await phone.fill('9830012345')
  await expect(phone).not.toHaveAttribute('aria-invalid', 'true')
  await consent.check()

  await page.getByLabel(/Preferred visit date/).fill('2020-01-01')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await expect(page.getByLabel(/Preferred visit date/)).toBeFocused()
  await expect(page.getByText('Please choose today or a later date.')).toBeVisible()
  await expect(page.getByRole('region', { name: /Not sent/ })).toHaveCount(0)
})

test('chosen flats can be removed one by one, down to a general enquiry', async ({ page }) => {
  await page.goto('/enquire?flats=7A,7C,99Z')
  await page.getByLabel('Your name').fill('Test Buyer')
  await page.getByRole('button', { name: 'Remove flat 7A' }).click()
  await expect(page).toHaveURL(/\/enquire\?flats=7C$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Enquire about flat 7C' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove flat 7C' }).click()
  await expect(page).toHaveURL(/\/enquire$/)
  await expect(page.getByText(/general enquiry/)).toBeVisible()
  await expect(page.getByLabel('Your name')).toHaveValue('Test Buyer')
})

test('WhatsApp opens a message to the sales number that names the flat', async ({ page }) => {
  const message = async (address: string) => {
    await page.goto(address)
    const link = page.getByRole('link', { name: 'WhatsApp us' })
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noreferrer')
    // Only the address is read: the test never opens WhatsApp.
    const url = new URL((await link.getAttribute('href'))!)
    expect(url.origin + url.pathname).toBe('https://wa.me/918420800555')
    return url.searchParams.get('text')
  }
  expect(await message('/flat/7A?no3d')).toMatch(/Flat 7A \(3 BHK, 7th floor\): http\S+\/flat\/7A\n/)
  expect(await message('/enquire?flats=7A,7C')).toMatch(/Flat 7A [^]*Flat 7C [^]*marked sold/)
  expect(await message('/enquire')).not.toContain('Flat ')
  await expect(page.getByText('WhatsApp number not added yet')).toHaveCount(0)
})

test('a sold flat offers similar available flats', async ({ page }) => {
  await page.goto('/flat/7C?no3d')
  await expect(page.getByText('Flat 7C is sold.')).toBeVisible()
  const similar = page.getByRole('list', { name: 'Similar available flats' }).getByRole('link')
  await expect(similar).toHaveCount(3)
  await expect(similar.first()).toHaveAttribute('href', '/flat/7F')
  await expect(page.getByRole('link', { name: 'Ask about similar flats' })).toHaveAttribute('href', '/enquire?flats=7C')
  await expect(page.getByRole('link', { name: 'Enquire', exact: true })).toHaveCount(0)
})

test('a divided flat shows no plan, rooms or bathroom count', async ({ page }) => {
  await page.goto('/flat/1F1?no3d')
  await expect(page.getByRole('heading', { level: 1, name: /Flat 1F1/ })).toContainText('1 BHK')
  await expect(page.getByText(/one half of the 2 BHK flat 1F/)).toBeVisible()
  await expect(page.locator('.flat-details')).toContainText('To be confirmed')
  await expect(page.locator('.flat-details')).toContainText('Price on request')
  await expect(page.locator('svg.plan')).toHaveCount(0)
  await expect(page.getByText('Room sizes')).toHaveCount(0)
  await expect(page.getByText(/toilets/i)).toHaveCount(0)
})

test('the offer shows only on available flats of the right type', async ({ page }) => {
  const offer = page.getByText(/50-inch LED TV/)
  await page.goto('/flat/7A?no3d')
  await expect(offer).toBeVisible()
  await expect(page.getByText('Terms and conditions apply')).toBeVisible()
  await page.goto('/enquire?flats=7F,7A')
  await expect(offer).toBeVisible()
  for (const address of ['/flat/7D?no3d', '/flat/7F?no3d', '/enquire?flats=7D,7F', '/enquire']) {
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(offer).toHaveCount(0)
  }
})

test('sharing without a share menu copies the address of the flat', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'share', { value: undefined }))
  await page.goto('/flat/7A?no3d')
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByText('Link copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${new URL(page.url()).origin}/flat/7A`)
})

test('when copying is blocked, the link is shown instead of claiming it was copied', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined })
    Object.defineProperty(Navigator.prototype, 'clipboard', { value: undefined })
  })
  await page.goto('/flat/7A?no3d')
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByLabel('Link to flat 7A')).toHaveValue(/\/flat\/7A$/)
  await expect(page.getByText('Link copied')).toHaveCount(0)
})
