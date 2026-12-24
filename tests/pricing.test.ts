import { describe, expect, it } from 'vitest'
import lockedJson from '../data/prices.locked.json'
import projectJson from '../data/project.json'
import unitTypesJson from '../data/unit-types.json'
import unitsJson from '../data/units.json'
import { isPlaceholder, isSampleData, units } from '../src/data'
import { validateData } from '../src/data/validate'

const check = (change: (u: typeof unitsJson) => unknown) => {
  const copy = structuredClone(unitsJson)
  change(copy)
  return validateData({ project: projectJson, unitTypes: unitTypesJson, units: copy }).errors
}
const flat = (id: string) => units.find((u) => u.id === id)!

describe('prices', () => {
  it('are nowhere in the public files: only whether a flat has one', () => {
    for (const u of unitsJson.units) expect(['rate', null], u.id).toContain(u.price)
    expect(JSON.stringify(unitsJson)).not.toMatch(/pricePerSqft/)
    expect(Object.keys(lockedJson).sort()).toEqual(['data', 'iv', 'rounds', 'salt'])
  })

  it('stay blank for a divided flat, whose area is not known', () => {
    expect(flat('1F1').price).toBeNull()
  })

  it('use the areas in the brochure', () => {
    const area = (id: string) => [flat(id).carpetArea, flat(id).verandahArea]
    expect(area('3A')).toEqual([777, 47])
    expect(area('3D')).toEqual([777, 47])
    expect(area('3E')).toEqual([777, 48])
    expect(area('3H')).toEqual([777, 48])
    for (const id of ['3B', '3C', '3F', '3G']) expect(area(id), id).toEqual([576, 40])
  })

  it('are no longer called sample data, and neither are the areas', () => {
    expect(isSampleData).toBe(false)
    expect(isPlaceholder('units.carpetArea')).toBe(false)
    expect(isPlaceholder('units.price')).toBe(false)
    expect(isPlaceholder('units.status')).toBe(false)
  })

  it('are refused in the public file, with the flat named', () => {
    expect(check((u) => Object.assign(u.units[0]!, { price: null }))).toEqual([])
    expect(check((u) => Object.assign(u.units[0]!, { price: 2_400_000 })).join()).toMatch(/1A.*price.*private/)
    expect(check((u) => Object.assign(u, { pricePerSqft: 1000 })).join()).toMatch(/pricePerSqft/)
  })

  it('need the super built-up area of the type', () => {
    expect(check((u) => delete (u.superBuiltUpArea as Record<string, number>)['3BHK']).join()).toMatch(/3BHK.*superBuiltUpArea/)
  })
})
