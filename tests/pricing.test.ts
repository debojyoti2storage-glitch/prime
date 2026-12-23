import { describe, expect, it } from 'vitest'
import projectJson from '../data/project.json'
import unitTypesJson from '../data/unit-types.json'
import unitsJson from '../data/units.json'
import { isPlaceholder, isSampleData, rateNote, units } from '../src/data'
import { validateData } from '../src/data/validate'

const check = (change: (u: typeof unitsJson) => unknown) => {
  const copy = structuredClone(unitsJson)
  change(copy)
  return validateData({ project: projectJson, unitTypes: unitTypesJson, units: copy }).errors
}
const flat = (id: string) => units.find((u) => u.id === id)!

describe('prices', () => {
  it("follow the owner's rate of 3,200 per sq ft of super built-up area, the same on every floor", () => {
    expect(unitsJson.pricePerSqft).toBe(3200)
    for (const u of units) if (!u.part) expect(u.price, u.id).toBe(u.type === '3BHK' ? 3_904_000 : 2_876_800)
    expect(projectJson.pricing.show).toBe(true)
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

  it('can be set for a single flat, or left as "on request"', () => {
    expect(check((u) => Object.assign(u.units[0]!, { price: 2_400_000 }))).toEqual([])
    expect(check((u) => Object.assign(u.units[0]!, { price: null }))).toEqual([])
  })

  it('say how they were worked out, but only for a flat sold at the rate', () => {
    expect(rateNote(flat('7A'))).toBe('₹3,200 × 1,220 sq ft super built-up area')
    expect(rateNote({ ...flat('7A'), price: 2_400_000 })).toBeNull()
    expect(rateNote(flat('1F1'))).toBeNull()
  })

  it('are refused, with the flat named, when they cannot be worked out or are mistyped', () => {
    expect(check((u) => delete (u.superBuiltUpArea as Record<string, number>)['3BHK']).join()).toMatch(/3BHK.*superBuiltUpArea/)
    expect(check((u) => Object.assign(u, { pricePerSqft: null })).join()).toMatch(/pricePerSqft/)
    expect(check((u) => Object.assign(u.units[0]!, { price: '23 lakh' })).join()).toMatch(/1A.*price/)
  })
})
