import { describe, expect, it } from 'vitest'
import { getType } from '../src/data'
import { overlapArea, roomRect } from '../src/lib/geometry'
import { CEILING, interiorParts, slabParts, wallParts } from '../src/lib/interior'

/** Owner, 25 December 2026: the bay behind the 3 BHK kitchen is outside the flat, and the cupboard stands inside. */
describe('3 BHK kitchen', () => {
  const type = getType('3BHK')
  const kitchen = roomRect(type.rooms.find((r) => r.id === 'kitchen')!)
  const bay = { minX: 5.1, minZ: -0.375, maxX: 6, maxZ: 0 }

  it('has a full wall between the room and the bay, as thick as beside the toilet', () => {
    const wall = { minX: kitchen.minX, minZ: 0, maxX: 6.125, maxZ: 0.2 }
    const full = wallParts(type).filter((p) => p.y0 === 0 && p.y1 === CEILING)
    expect(full.reduce((sum, p) => sum + overlapArea(roomRect(p), wall), 0)).toBeCloseTo((6.125 - kitchen.minX) * 0.2, 6)
  })

  it.each([true, false])('leaves the bay empty and without a floor, like the duct beside it (furnished: %s)', (furnished) => {
    for (const p of [...interiorParts(type, furnished), ...slabParts(type)]) expect(overlapArea(roomRect(p), bay), p.mat).toBeLessThan(1e-6)
  })

  it('has the cupboard beside the worktop, with its front in the same line', () => {
    const counter = type.furniture.find((f) => f.id === 'kitchen-counter-n')!
    const cupboard = type.furniture.find((f) => f.room === 'kitchen' && f.kind === 'wardrobe')!
    expect(cupboard.z + cupboard.d).toBeCloseTo(counter.z + counter.d, 6)
    expect(cupboard.z).toBeCloseTo(counter.z, 6)
    expect(cupboard.x + cupboard.w).toBeCloseTo(counter.x, 6)
    expect(cupboard.x).toBeCloseTo(kitchen.minX, 6)
  })
})
