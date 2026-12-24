import { describe, expect, it } from 'vitest'
import { floorPlate, project, units } from '../src/data'
import { bearingToWorld, compassPoint, sideFacing, worldToBearing } from '../src/lib/compass'
import projectJson from '../data/project.json'
import unitTypes from '../data/unit-types.json'
import unitsJson from '../data/units.json'
import { validateData } from '../src/data/validate'

describe('compass directions', () => {
  it('the road side of the block faces 130 degrees, south-east', () => {
    expect(project.orientation.roadBearing).toBe(130)
    expect(sideFacing('back', 130)).toBe('SE')
    expect(sideFacing('left', 130)).toBe('SW')
    expect(sideFacing('front', 130)).toBe('NW')
    expect(sideFacing('right', 130)).toBe('NE')
  })

  it('gives every flat the direction of its own side', () => {
    for (const u of units) {
      const { side } = floorPlate.slots.find((s) => s.id === u.position)!
      expect(u.facing, u.id).toBe(sideFacing(side, project.orientation.roadBearing))
    }
  })

  it('turns a compass bearing into a direction in the 3D world, road at +z', () => {
    const [x, z] = bearingToWorld(130, 130)
    expect(x).toBeCloseTo(0)
    expect(z).toBeCloseTo(1)
    // North-east is to the right, seen from the road.
    expect(bearingToWorld(40, 130)[0]).toBeCloseTo(1)
    // The sun sets behind and to the left.
    const west = bearingToWorld(270, 130)
    expect(west[0]).toBeLessThan(0)
    expect(west[1]).toBeLessThan(0)
  })

  it('reads the direction of the view back as a bearing, all the way round', () => {
    for (let bearing = 0; bearing < 360; bearing += 7) {
      const [x, z] = bearingToWorld(bearing, 130)
      expect(worldToBearing(x, z, 130), `${bearing}`).toBeCloseTo(bearing)
    }
    expect([359, 0, 22, 23, 130, 310].map(compassPoint)).toEqual(['N', 'N', 'N', 'NE', 'SE', 'NW'])
  })

  it('a flat with the wrong direction is reported with a readable error', () => {
    const bad = structuredClone(unitsJson)
    bad.units.find((u) => u.id === '7D')!.facing = 'N'
    const { errors } = validateData({ project: projectJson, unitTypes, units: bad })
    expect(errors.some((e) => e.includes('7D') && e.includes('SE'))).toBe(true)
  })
})
