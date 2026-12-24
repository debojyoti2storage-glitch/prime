import { describe, expect, it } from 'vitest'
import project from '../data/project.json'
import unitTypesJson from '../data/unit-types.json'
import unitsFile from '../data/units.json'
import { floorPlate, getType, unitTypesFile } from '../src/data'
import { validateData } from '../src/data/validate'
import { inverseTransformPoint, overlapArea, rectArea, roomRect, transformPoint, type Rect } from '../src/lib/geometry'
import { CEILING, cutAt, fillRects, interiorParts, isSolidFurniture, solidRects, startPose, wallParts } from '../src/lib/interior'
import { PLAYER_RADIUS, findPath, hitsSolid, moveCircle, navFor, viewpoint } from '../src/lib/walk'

const types = unitTypesFile.types
const sum = (rects: Rect[]) => rects.reduce((s, r) => s + rectArea(r), 0)
const centre = (r: Rect) => ({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 })
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

describe('fillRects', () => {
  it('cuts a hole out of a rectangle without losing or double-counting area', () => {
    const out = fillRects([{ minX: 0, minZ: 0, maxX: 4, maxZ: 3 }], [{ minX: 1, minZ: 1, maxX: 2, maxZ: 2 }])
    expect(sum(out)).toBeCloseTo(11, 6)
    for (let a = 0; a < out.length; a++)
      for (let b = a + 1; b < out.length; b++) expect(overlapArea(out[a]!, out[b]!)).toBeLessThan(1e-9)
  })
})

describe('walls', () => {
  it.each(types)('$id: never stand inside a room', (type) => {
    const low = wallParts(type).filter((p) => p.y0 < 2)
    expect(low.length).toBeGreaterThan(10)
    for (const wall of low)
      for (const room of type.rooms) expect(overlapArea(roomRect(wall), roomRect(room)), room.id).toBeLessThan(1e-6)
  })

  it.each(types)('$id: leave every doorway open up to the door height', (type) => {
    for (const door of type.doors) {
      const over = wallParts(type).filter((p) => overlapArea(roomRect(p), roomRect(door)) > 1e-6)
      for (const p of over) expect(p.y0, door.id).toBeGreaterThanOrEqual(door.height)
    }
  })

  it.each(types)('$id: leave a hole of the right height for every window', (type) => {
    for (const w of type.windows) {
      const parts = wallParts(type).filter((p) => overlapArea(roomRect(p), roomRect(w)) > 1e-6)
      const filled = parts.reduce((s, p) => s + (p.y1 - p.y0), 0)
      expect(CEILING - filled, w.id).toBeCloseTo(w.height, 6)
    }
  })
})

describe('interior model', () => {
  it.each(types)('$id: has a floor for every room, matching the plan area', (type) => {
    for (const room of type.rooms) {
      const floor = interiorParts(type).filter((p) => p.layer === 'floor' && p.room === room.id)
      const area = floor.reduce((s, p) => s + p.w * p.d, 0)
      const want = room.planDims ? room.planDims[0]! * room.planDims[1]! : room.w * room.d
      expect(area, room.id).toBeCloseTo(want, 4)
    }
  })

  it.each(types)('$id: the dollhouse cut leaves nothing above the cut height', (type) => {
    const cut = cutAt(interiorParts(type), 1.4)
    expect(cut.length).toBeGreaterThan(50)
    for (const p of cut) {
      expect(p.y1).toBeLessThanOrEqual(1.4)
      expect(p.y1).toBeGreaterThan(p.y0)
    }
  })
})

describe('the wall to the balcony', () => {
  it.each(types)('$id: has one single door with a window beside it, as on the photos of the site', (type) => {
    const doors = type.doors.filter((d) => d.connects.includes('verandah'))
    expect(doors).toHaveLength(1)
    const door = doors[0]!
    expect(door.width).toBeCloseTo(0.9)
    const room = door.connects.find((r) => r !== 'verandah')!
    const outer = type.balconies[0]!.faces
    const window = type.windows.find((w) => w.room === room && w.id.endsWith('-verandah'))!
    expect(window.faces).toBe(outer)
    expect(window.wallAxis).toBe(door.wallAxis)
    // Solid wall between the two, from the floor to the ceiling.
    const runX = door.wallAxis === 'x'
    const [a, b] = [door, window].map((o) => (runX ? { from: o.x, to: o.x + o.w } : { from: o.z, to: o.z + o.d })).sort((p, q) => p.from - q.from)
    const middle = (a!.to + b!.from) / 2
    expect(b!.from - a!.to).toBeGreaterThan(0.2)
    const spot = runX ? { x: middle, z: door.z + door.d / 2 } : { x: door.x + door.w / 2, z: middle }
    const wall = wallParts(type).filter((p) => spot.x > p.x && spot.x < p.x + p.w && spot.z > p.z && spot.z < p.z + p.d)
    expect(wall.some((p) => p.y0 === 0 && p.y1 === CEILING)).toBe(true)
  })
})

describe('furniture', () => {
  it.each(types)('$id: every room except passages is furnished', (type) => {
    const furnished = new Set(type.furniture.map((f) => f.room))
    for (const room of type.rooms) if (room.kind !== 'passage') expect(furnished, room.id).toContain(room.id)
  })

  it.each(types)('$id: pieces do not overlap each other', (type) => {
    const solid = type.furniture.filter(isSolidFurniture)
    for (let a = 0; a < solid.length; a++)
      for (let b = a + 1; b < solid.length; b++)
        expect(overlapArea(roomRect(solid[a]!), roomRect(solid[b]!)), `${solid[a]!.id} / ${solid[b]!.id}`).toBeLessThan(1e-6)
  })

  it('outside its room is reported with a readable error', () => {
    const bad = clone(unitTypesJson)
    bad.types[0]!.furniture[0]!.x = 50
    const id = bad.types[0]!.furniture[0]!.id
    const { errors } = validateData({ project, unitTypes: bad, units: unitsFile })
    expect(errors.some((e) => e.includes(`3BHK.${id}`) && e.includes('outside'))).toBe(true)
  })
})

describe('walking', () => {
  it.each(types)('$id: starts just inside the front door, clear of everything', (type) => {
    const living = type.rooms.find((r) => r.id === 'living')!
    const p = startPose(type)
    const r = roomRect(living)
    expect(p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ).toBe(true)
    expect(hitsSolid(p, solidRects(type), PLAYER_RADIUS)).toBe(false)
  })

  it.each(types)('$id: every room can be walked to from the front door, around the furniture', (type) => {
    const nav = navFor(type)
    for (const room of type.rooms) {
      const r = roomRect(room)
      const path = findPath(nav, startPose(type), centre(r))
      expect(path, room.id).not.toBeNull()
      const end = path!.at(-1)!
      expect(end.x >= r.minX && end.x <= r.maxX && end.z >= r.minZ && end.z <= r.maxZ, room.id).toBe(true)
    }
  })

  it.each(types)('$id: a path never crosses a wall or furniture', (type) => {
    const nav = navFor(type)
    const solids = solidRects(type)
    for (const room of type.rooms) {
      const path = [startPose(type), ...findPath(nav, startPose(type), centre(roomRect(room)))!]
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!
        const b = path[i]!
        for (let t = 0; t <= 1; t += 0.02) {
          const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
          expect(hitsSolid(p, solids, PLAYER_RADIUS * 0.8), `${room.id} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBe(false)
        }
      }
    }
  })

  it.each(types)('$id: walls block, whatever direction and however long the step', (type) => {
    const solids = solidRects(type)
    const f = type.footprint
    for (let deg = 0; deg < 360; deg += 15) {
      let p: { x: number; z: number } = startPose(type)
      for (let i = 0; i < 8; i++) {
        const a = ((deg + i * 47) * Math.PI) / 180
        p = moveCircle(p, { x: Math.cos(a) * 3, z: Math.sin(a) * 3 }, solids, PLAYER_RADIUS)
        expect(hitsSolid(p, solids, PLAYER_RADIUS - 1e-6)).toBe(false)
        expect(p.x > f.minX && p.x < f.maxX && p.z > f.minZ && p.z < f.maxZ).toBe(true)
      }
    }
  })

  it('never lets anyone through a wall or over the railing, in any direction and at any frame rate', () => {
    for (const type of types) {
      const { solids } = navFor(type)
      const start = startPose(type)
      for (const frame of [0.03, 0.4]) {
        for (let angle = 0; angle < 360; angle += 5) {
          const a = (angle * Math.PI) / 180
          let p = { x: start.x, z: start.z }
          for (let gone = 0; gone < 20; gone += frame) {
            p = moveCircle(p, { x: Math.cos(a) * frame, z: Math.sin(a) * frame }, solids, PLAYER_RADIUS)
          }
          expect(hitsSolid(p, solids, PLAYER_RADIUS - 1e-6), `${type.id} ${angle}°`).toBe(false)
          // Anywhere they can end up is a room, or a doorway between two rooms.
          const near = type.rooms.some((m) => p.x > m.x - 0.25 && p.x < m.x + m.w + 0.25 && p.z > m.z - 0.25 && p.z < m.z + m.d + 0.25)
          expect(near, `${type.id} ${angle}°`).toBe(true)
        }
      }
    }
  })

  it('slides along a wall instead of sticking to it', () => {
    const wall = [{ minX: 0, minZ: 1, maxX: 10, maxZ: 1.2 }]
    const p = moveCircle({ x: 2, z: 0.5 }, { x: 1, z: 1 }, wall, 0.2)
    expect(p.x).toBeCloseTo(3, 1)
    expect(p.z).toBeLessThanOrEqual(0.8)
  })
})

describe('placing a flat in the building', () => {
  it.each(floorPlate.slots)('flat $id: plan taps convert back to the same spot', (slot) => {
    const p = centre(roomRect(getType(slot.type).rooms[0]!))
    const back = inverseTransformPoint(slot, transformPoint(slot, p))
    expect(back.x).toBeCloseTo(p.x, 6)
    expect(back.z).toBeCloseTo(p.z, 6)
  })
})

describe('room viewpoints', () => {
  it.each(types)('$id: each room has a clear spot inside it to stand and look from', (type) => {
    for (const room of type.rooms) {
      const v = viewpoint(type, room.id)
      const r = roomRect(room)
      expect(v.x >= r.minX && v.x <= r.maxX && v.z >= r.minZ && v.z <= r.maxZ, room.id).toBe(true)
      expect(hitsSolid(v, solidRects(type), PLAYER_RADIUS), room.id).toBe(false)
      expect(Math.hypot(v.dir.x, v.dir.z), room.id).toBeCloseTo(1, 6)
    }
  })

  it.each(types)('$id: the room with the balcony door is seen looking towards the balcony', (type) => {
    const room = type.doors.find((d) => d.connects.includes('verandah'))!.connects.find((r) => r !== 'verandah')!
    const out = viewpoint(type, 'verandah').dir
    const { dir } = viewpoint(type, room)
    expect(dir.x * out.x + dir.z * out.z).toBeGreaterThan(0.3)
  })

  it.each(types)('$id: the verandah view looks out over the railing', (type) => {
    const out = { '-x': [-1, 0], '+x': [1, 0], '-z': [0, -1], '+z': [0, 1] }[type.balconies[0]!.faces]
    const { dir } = viewpoint(type, 'verandah')
    expect([dir.x, dir.z]).toEqual(out)
  })
})
