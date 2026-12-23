import { test } from '@playwright/test'
import { waitForScene } from './helpers'

test.skip(!process.env.SHOTS, 'set SHOTS=1 to capture review screenshots')

/** Name, address, whether to wait for 3D, and buttons to press first. */
const shots: [string, string, boolean, ...string[]][] = [
  ['building', '/', true],
  ['floor-7', '/floor/7', true],
  ['flat-7C', '/flat/7C', true],
  ['list', '/list', false],
  ['inside-7A', '/flat/7A/inside', true],
  ['walk-living-7A', '/flat/7A/walk', true],
  ['walk-bedroom-7B', '/flat/7B/walk', true, 'Bedroom 1'],
  ['walk-balcony-7B', '/flat/7B/walk', true, 'Balcony view'],
  ['walk-bedroom-7A', '/flat/7A/walk', true, 'Bedroom 1'],
  ['walk-balcony-10E', '/flat/10E/walk', true, 'Balcony view'],
  ['evening-building', '/', true, 'Evening light'],
  ['evening-floor-7', '/floor/7', true, 'Evening light'],
  ['evening-inside-7A', '/flat/7A/inside', true, 'Evening light'],
  ['evening-living-7A', '/flat/7A/walk', true, 'Evening light'],
  ['evening-bedroom-7B', '/flat/7B/walk', true, 'Bedroom 1', 'Evening light'],
  ['evening-balcony-10E', '/flat/10E/walk', true, 'Balcony view', 'Evening light'],
  ['plan-7A', '/flat/7A/plan', false],
  ['flat-7A', '/flat/7A', true],
  ['compare', '/compare?flats=7A,7F,8H', false],
  ['enquire', '/enquire?flats=7A', false],
]

for (const [name, url, scene, ...buttons] of shots) {
  test(`screenshot ${name}`, async ({ page }, info) => {
    await page.goto(url)
    if (scene) await waitForScene(page)
    for (const button of buttons) {
      await page.getByRole('button', { name: button }).click()
      await waitForScene(page)
    }
    await page.screenshot({ path: `screenshots/${info.project.name}-${name}.png` })
  })
}
