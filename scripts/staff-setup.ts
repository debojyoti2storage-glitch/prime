/*
 * Reads private/staff.json (password and prices; never sent to GitHub) and writes
 *  - data/prices.locked.json: the prices, locked with the password, which the site carries
 *  - private/Code.gs: the booking script with the present statuses, to paste into Google. Bookings have a password of
 *    their own: "bookingPassword" in staff.json, or typed into the script by hand.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { units } from '../src/data'
import { readPrices } from '../src/lib/liveUnits'
import { lock } from '../src/lib/lockbox'

const text = readFileSync('private/staff.json', 'utf8')
const { password, bookingPassword } = JSON.parse(text) as { password?: string; bookingPassword?: string }
const prices = readPrices(text)
if (!password || !prices) {
  console.error('✖ private/staff.json needs "password", "pricePerSqft" and "flatPrices".')
  process.exit(1)
}
for (const id of Object.keys(prices.flatPrices))
  if (!units.some((u) => u.id === id)) {
    console.error(`✖ private/staff.json → flatPrices names flat ${id}, which does not exist.`)
    process.exit(1)
  }

writeFileSync('data/prices.locked.json', JSON.stringify(await lock(password, JSON.stringify(prices)), null, 2) + '\n')

const word = { available: 'Open', 'on-hold': 'On hold', sold: 'Booked' }
const start = JSON.stringify(Object.fromEntries(units.map((u) => [u.id, word[u.status]])))
const script = readFileSync('bookings/Code.gs', 'utf8')
writeFileSync('private/Code.gs', script.replace("'__PASSWORD__'", () => JSON.stringify(bookingPassword ?? 'TYPE-THE-BOOKING-PASSWORD-HERE')).replace('__START__', () => start))
console.log('✔ Prices locked, and the booking script written to private/Code.gs.')
if (!bookingPassword) console.log('  Type the booking password into the script in Google yourself: private/staff.json has no "bookingPassword".')
