import { describe, expect, it } from 'vitest'
import { project, unitTypesFile as unitTypes, units } from '../src/data'
import { LOOKS, isLit, sunDirection } from '../src/lib/daylight'
import { CEILING, roomLamps } from '../src/lib/interior'
import { glassBoxes } from '../src/three/layout'

describe('day and evening light', () => {
  const road = project.orientation.roadBearing

  it('by day the sun is high in the south, by evening low in the west', () => {
    const day = sunDirection('day', road)
    const evening = sunDirection('evening', road)
    expect(Math.hypot(...day)).toBeCloseTo(1)
    expect(day[1]).toBeGreaterThan(0.6)
    // The road side faces south-east, so the day sun falls on it and the evening sun does not.
    expect(day[2]).toBeGreaterThan(0)
    expect(evening[2]).toBeLessThan(0)
    expect(evening[0]).toBeLessThan(0)
    expect(evening[1]).toBeLessThan(0.2)
  })

  it('lights lamps only in the evening', () => {
    expect(LOOKS.day.lamps).toBe(0)
    expect(LOOKS.evening.lamps).toBeGreaterThan(0)
  })

  it('lights about half the windows, always the same ones, whatever the status of the flat', () => {
    const lit = glassBoxes.map((g, i) => isLit(g.unitId, i))
    expect(glassBoxes.map((g, i) => isLit(g.unitId, i))).toEqual(lit)
    const share = (status: string) => {
      const mine = lit.filter((_, i) => units.find((u) => u.id === glassBoxes[i]!.unitId)!.status === status)
      return mine.filter(Boolean).length / mine.length
    }
    for (const s of ['sold', 'available']) {
      expect(share(s), s).toBeGreaterThan(0.35)
      expect(share(s), s).toBeLessThan(0.7)
    }
  })

  it.each(unitTypes.types)('$id: every room has its own lamp under the ceiling', (type) => {
    const lamps = roomLamps(type)
    expect(lamps.map((l) => l.room)).toEqual(type.rooms.map((r) => r.id))
    for (const l of lamps) {
      expect(l.x > l.rect.minX && l.x < l.rect.maxX && l.z > l.rect.minZ && l.z < l.rect.maxZ, l.room).toBe(true)
      expect(l.y).toBeLessThan(CEILING)
    }
  })
})
