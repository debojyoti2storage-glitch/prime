import { describe, expect, it } from 'vitest'
import project from '../data/project.json'
import unitTypes from '../data/unit-types.json'
import unitsFile from '../data/units.json'
import { validateData } from '../src/data/validate'
import { getSlot, getType, units, unitTypesFile } from '../src/data'
import { PLATE_L, PLATE_W, TOP_FLOOR, elevation, flatParts, railingBoxes, shadeBoxes, type WorldBox } from '../src/three/layout'
import { overlapArea, rectArea, roomRect, transformRect, unreachableRooms } from '../src/lib/geometry'
import { formatINR } from '../src/lib/format'

const planRect = (b: WorldBox) => ({
  minX: b.cx - b.w / 2 + PLATE_W / 2,
  maxX: b.cx + b.w / 2 + PLATE_W / 2,
  minZ: b.cz - b.d / 2 + PLATE_L / 2,
  maxZ: b.cz + b.d / 2 + PLATE_L / 2,
})
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

describe('data files', () => {
  it('pass validation', () => {
    const { errors } = validateData({ project, unitTypes, units: unitsFile })
    expect(errors).toEqual([])
  })

  it('report readable errors for a bad status', () => {
    const bad = clone(unitsFile)
    ;(bad.units[0] as { status: string }).status = 'booked'
    const { errors } = validateData({ project, unitTypes, units: bad })
    expect(errors.join('\n')).toMatch(/data\/units\.json → flat 1A, status/)
  })

  it('report a divided flat with only one half, or listed whole as well', () => {
    const half = clone(unitsFile)
    half.units = half.units.filter((u) => u.id !== '1F2')
    expect(validateData({ project, unitTypes, units: half }).errors).toContain('data/units.json: flat 1F is divided, but only 1F1 is listed')
    const both = clone(unitsFile)
    both.units.push({ ...both.units.find((u) => u.id === '2F')!, id: '1F', floor: 1 })
    expect(validateData({ project, unitTypes, units: both }).errors).toContain('data/units.json: flat 1F is listed both whole and divided (1F1, 1F2)')
  })

  it('report a missing flat', () => {
    const bad = clone(unitsFile)
    bad.units = bad.units.filter((u) => u.id !== '7C')
    const { errors } = validateData({ project, unitTypes, units: bad })
    expect(errors).toContain('data/units.json: flat 7C (floor 7, position C) is missing')
  })

  it('report a room whose drawn size disagrees with the plan', () => {
    const bad = clone(unitTypes)
    bad.types[0]!.rooms[0]!.w = 3.9
    const { errors } = validateData({ project, unitTypes: bad, units: unitsFile })
    expect(errors.some((e) => e.includes('does not match the plan'))).toBe(true)
  })
})

describe('3D building', () => {
  it('has a box for every flat in units.json', () => {
    // 88 flats on the drawing, one of them divided in two.
    expect(units).toHaveLength(89)
    units.forEach((u, i) => {
      const area = flatParts.filter((p) => p.unit === i).reduce((sum, p) => sum + p.box.w * p.box.d, 0)
      // Solid parts leave the balcony open, so they cover the rooms and walls but not the balcony.
      if (u.carpetArea === null) return expect(area, `flat ${u.id}`).toBeGreaterThan(20)
      const rooms = u.carpetArea / 10.7639
      expect(area, `flat ${u.id}`).toBeGreaterThan(rooms)
      expect(area, `flat ${u.id}`).toBeLessThan(rooms * 1.4)
    })
  })

  it('gives every flat an open balcony with a railing, not a painted panel', () => {
    units.forEach((u, i) => {
      const slot = getSlot(u.position)
      const type = getType(slot.type)
      const balcony = transformRect(slot, roomRect(type.rooms.find((r) => r.kind === 'verandah')!))
      for (const { box } of flatParts.filter((p) => p.unit === i)) expect(overlapArea(planRect(box), balcony), u.id).toBeLessThan(1e-6)
      // Only one half of a divided flat keeps the balcony.
      if (u.part !== 2) expect(railingBoxes.filter((r) => r.unitId === u.id).length, u.id).toBeGreaterThan(5)
    })
  })

  it('shades every outside window, as on the drawing', () => {
    const shades = (floor: number, position: string) => shadeBoxes.filter((s) => s.floor === floor && s.unitId.startsWith(`${floor}${position}`)).length
    for (const u of units) expect(shades(u.floor, u.position), u.id).toBeGreaterThanOrEqual(5)
    expect(shades(1, 'F')).toBe(shades(2, 'F'))
  })

  it('places flats on one floor without overlap, at the right height', () => {
    for (let floor = 1; floor <= TOP_FLOOR; floor++) {
      const idx = units.map((u, i) => (u.floor === floor ? i : -1)).filter((i) => i >= 0)
      expect(idx).toHaveLength(floor === 1 ? 9 : 8)
      const rects = flatParts.filter((p) => idx.includes(p.unit)).map(({ box: b }) => {
        return planRect(b)
      })
      for (let a = 0; a < rects.length; a++)
        for (let b = a + 1; b < rects.length; b++) expect(overlapArea(rects[a]!, rects[b]!)).toBeLessThan(1e-6)
    }
    expect(elevation(1)).toBe(3)
    expect(elevation(7)).toBe(21)
  })
})

describe('rooms', () => {
  it("each room's area matches its plan dimensions", () => {
    for (const type of unitTypes.types) {
      for (const room of type.rooms) {
        if (!room.planDims) continue
        const [a, b] = room.planDims as [number, number]
        expect(rectArea(roomRect(room)), `${type.id}.${room.id}`).toBeCloseTo(a * b, 4)
      }
    }
  })
})

describe('doors', () => {
  it('every room can be reached from the front door', () => {
    for (const type of unitTypesFile.types) expect(unreachableRooms(type), type.id).toEqual([])
  })

  it('report a room that lost its door', () => {
    const bad = clone(unitTypes)
    bad.types[0]!.doors = bad.types[0]!.doors.filter((d) => d.id !== 'door-kitchen')
    const { errors } = validateData({ project, unitTypes: bad, units: unitsFile })
    expect(errors).toContain('data/unit-types.json → 3BHK.kitchen: cannot be reached from the front door')
  })
})

describe('format', () => {
  it('writes rupees Indian style', () => {
    expect(formatINR(8550000)).toBe('₹ 85.5 lakh')
    expect(formatINR(12000000)).toBe('₹ 1.2 crore')
    expect(formatINR(3740000)).toBe('₹ 37.4 lakh')
    // Never rounded up past what the buyer would pay.
    expect(formatINR(2486400)).toBe('₹ 24.86 lakh')
    expect(formatINR(null)).toBe('Price on request')
  })
})
