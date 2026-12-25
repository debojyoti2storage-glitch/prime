import { describe, expect, it } from 'vitest'
import { project, unitTypesFile } from '../src/data'
import { festiveOn } from '../src/festive/when'
import { festiveRoom, withoutPlants } from '../src/festive/room'
import { GATE_TREE, balconyGarlands, buildingLights, palmLights, streetLine } from '../src/festive/building'
import { isSolidFurniture } from '../src/lib/furniture'
import { overlapArea, roomRect } from '../src/lib/geometry'
import { interiorParts } from '../src/lib/interior'
import { GATE, GATE_LEAVES, PALMS, ROAD, WALL_Z, corners } from '../src/three/site'

const types = unitTypesFile.types
const season = { show: true, until: '2027-01-10' }

describe('festive look', () => {
  it('ends by itself after its last day in India, or at once with the switch', () => {
    expect(festiveOn(season, new Date('2026-12-25T12:00:00+05:30'), '')).toBe(true)
    expect(festiveOn(season, new Date('2027-01-10T23:00:00+05:30'), '')).toBe(true)
    expect(festiveOn(season, new Date('2027-01-11T00:00:30+05:30'), '')).toBe(false)
    expect(festiveOn({ ...season, show: false }, new Date('2026-12-25T12:00:00+05:30'), '')).toBe(false)
  })

  it('can be left out or looked at with the address, for pictures and tests', () => {
    expect(festiveOn(season, new Date('2026-12-25T12:00:00+05:30'), '?festive=no')).toBe(false)
    expect(festiveOn({ ...season, show: false }, new Date('2028-06-01'), '?festive=yes')).toBe(true)
  })

  it('has a last day in the settings', () => {
    expect(project.festive.until).toMatch(/^\d{4}-\d\d-\d\d$/)
  })

  it.each(types)('$id: trees stand in their room, clear of the furniture', (type) => {
    const { trees } = festiveRoom(type)
    expect(trees.some((t) => t.room === 'living' && t.h >= 1.4)).toBe(true)
    for (const t of trees) {
      const at = { minX: t.x - t.r, maxX: t.x + t.r, minZ: t.z - t.r, maxZ: t.z + t.r }
      const room = roomRect(type.rooms.find((r) => r.id === t.room)!)
      expect(at.minX >= room.minX && at.maxX <= room.maxX && at.minZ >= room.minZ && at.maxZ <= room.maxZ, t.room).toBe(true)
      for (const f of type.furniture.filter((f) => f.kind !== 'plant' && isSolidFurniture(f))) expect(overlapArea(at, roomRect(f)), f.id).toBeLessThan(0.01)
    }
  })

  it.each(types)('$id: every bed gets tartan and a garland, and nothing goes into the bathrooms', (type) => {
    const { parts, garlands, trees, lamps } = festiveRoom(type)
    const wet = new Set(type.rooms.filter((r) => r.kind === 'toilet').map((r) => r.id))
    for (const bed of type.furniture.filter((f) => f.kind === 'bed')) {
      expect(parts.some((p) => p.room === bed.room && p.mat === 'tartan'), bed.id).toBe(true)
      expect(garlands.some((g) => g.room === bed.room), bed.id).toBe(true)
    }
    for (const thing of [...parts, ...garlands, ...trees, ...lamps]) expect(wet.has(thing.room ?? '')).toBe(false)
  })

  it.each(types)('$id: without it the rooms are exactly as before', (type) => {
    for (const mat of ['tartan', 'berry'] as const) expect(interiorParts(type).some((p) => p.mat === mat)).toBe(false)
    expect(withoutPlants(type).furniture.length).toBeLessThan(type.furniture.length)
  })

  it('hangs lights on every balcony, from the roof and down the corners', () => {
    const { balconies, roof, drops } = buildingLights()
    expect(balconies.length).toBeGreaterThan(88 * 5)
    expect(roof.length).toBeGreaterThan(150)
    expect(drops.length).toBeGreaterThan(300)
    expect(balconies.length + roof.length + drops.length).toBeLessThan(9000)
    for (const p of [...balconies, ...roof, ...drops]) expect(p.every(Number.isFinite)).toBe(true)
  })

  it('puts the big tree in front of the gate, with a lane for cars on both sides', () => {
    const { x, z, r } = GATE_TREE
    // Outside the wall and off the road.
    expect(z - r).toBeGreaterThan(WALL_Z - 1.2)
    expect(z + r).toBeLessThan(ROAD.z - ROAD.width / 2 + 0.6)
    expect(Math.abs(x - GATE.x)).toBeLessThan(0.01)
    expect(GATE.width / 2 - r).toBeGreaterThan(3)
    for (const leaf of GATE_LEAVES) for (const c of corners(leaf)) expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(r + 0.3)
  })

  it('dresses the palms, the wall, the gate and the road front', () => {
    expect(palmLights().length).toBeGreaterThan(PALMS.length * 40)
    const { wall, arch } = streetLine()
    expect(wall.length).toBeGreaterThan(6)
    // High enough for a lorry to pass under.
    expect(Math.min(...arch.map((p) => p[1]))).toBeGreaterThan(4.2)
    // One on every balcony of the building.
    expect(balconyGarlands()).toHaveLength(88)
  })
})
