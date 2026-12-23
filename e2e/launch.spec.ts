import { expect, test } from '@playwright/test'
import { waitForScene } from './helpers'

test('without JavaScript, a flat page still names the flat and gives a number to call', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  await page.goto(`${baseURL}/flat/7C`)
  await expect(page).toHaveTitle(/^Flat 7C, 2 BHK/)
  await expect(page.getByText('Shyam Residency Prime').first()).toBeVisible()
  await expect(page.getByRole('link', { name: '+91 84208 00555' })).toBeVisible()
})

test('if the 3D files cannot be fetched, the visitor can try again or use the list', async ({ page }) => {
  await page.route(/assets\/Scene-.*\.js/, (r) => r.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('3D view could not be loaded')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.getByRole('alert').getByRole('link', { name: 'List of all flats' }).click()
  await expect(page.getByRole('table')).toBeVisible()
})

test('the list does not fetch any 3D code', async ({ page }) => {
  const files: string[] = []
  page.on('request', (r) => files.push(r.url()))
  await page.goto('/list')
  await expect(page.getByRole('table')).toBeVisible()
  expect(files.filter((f) => /three|Scene/.test(f))).toEqual([])
})

test('the graphics check is made once, not twice', async ({ page }) => {
  await page.addInitScript(() => {
    const made = new Set<HTMLCanvasElement>()
    ;(window as unknown as { __webgl: Set<HTMLCanvasElement> }).__webgl = made
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: Parameters<typeof get>) {
      if (String(a[0]).startsWith('webgl')) made.add(this)
      return get.apply(this, a)
    } as typeof get
  })
  await page.goto('/')
  await waitForScene(page)
  // One to find out what the device can do, one for the building itself.
  expect(await page.evaluate(() => (window as unknown as { __webgl: Set<unknown> }).__webgl.size)).toBe(2)
})
