import { existsSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { floorPlate } from '../src/data'

it.each(floorPlate.slots.map((s) => s.id))('the printed pages of flats %s have both views from above', (id) => {
  for (const state of ['furnished', 'unfurnished']) {
    const file = `public/print/${id}-${state}.webp`
    expect(existsSync(file), `${file} is missing: run "npm run share-images -- print ${id}"`).toBe(true)
    expect(statSync(file).size).toBeGreaterThan(20_000)
  }
})
