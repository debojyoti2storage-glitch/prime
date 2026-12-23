import { describe, expect, it } from 'vitest'
import { unitTypesFile } from '../src/data'
import { FurnitureSchema } from '../src/data/schema'
import { bakeDaylight } from '../src/lib/daylightMap'
import { furnitureParts, isLoose } from '../src/lib/furniture'
import { overlapArea, roomRect } from '../src/lib/geometry'
import { CEILING, contactShadows, interiorParts, solidRects, startPose } from '../src/lib/interior'
import { viewSearch } from '../src/lib/furnished'
import { PLAYER_RADIUS, findPath, hitsSolid, navFor, standNear, viewpoint } from '../src/lib/walk'

const types = unitTypesFile.types
const kinds = FurnitureSchema.shape.kind.options

describe('furnished or empty', () => {
  it('every kind of piece is either loose furniture or a fitting', () => {
    for (const kind of kinds) expect(typeof isLoose(kind), kind).toBe('boolean')
    expect(kinds.filter((k) => !isLoose(k)).sort()).toEqual(['basin', 'counter', 'shower', 'wc'])
  })

  it.each(types)('$id: the empty flat has no loose pieces, curtains, rugs or fans, but keeps its fittings', (type) => {
    const parts = interiorParts(type, false)
    const loose = type.furniture.filter((f) => isLoose(f.kind))
    expect(loose.length).toBeGreaterThan(8)
    const mats = new Set(parts.map((p) => p.mat))
    for (const mat of ['curtain', 'sofa', 'bedspread', 'linen', 'rug', 'cupboard', 'leaf', 'art', 'fan'] as const) expect(mats, mat).not.toContain(mat)
    for (const mat of ['marble', 'wallTile', 'door', 'glass', 'railing', 'ceramic', 'granite'] as const) expect(mats, mat).toContain(mat)
    // Nothing is left of a cupboard: its recess is an open alcove with a floor.
    for (const r of type.recesses) {
      const inside = { minX: r.x + 0.05, minZ: r.z + 0.05, maxX: r.x + r.w - 0.05, maxZ: r.z + r.d - 0.05 }
      const there = parts.filter((p) => overlapArea(roomRect(p), inside) > 1e-6)
      expect(there.some((p) => p.layer === 'floor'), r.id).toBe(true)
      for (const p of there) expect(p.y1 < 0.05 || p.y0 >= 2.2, `${r.id} ${p.mat}`).toBe(true)
    }
  })

  it.each(types)('$id: every room has a ceiling light in both views', (type) => {
    for (const furnished of [true, false])
      for (const room of type.rooms) {
        const lights = interiorParts(type, furnished).filter((p) => p.mat === 'glow' && p.y1 > 2.5 && p.y1 <= CEILING && p.room === room.id)
        expect(lights.length, `${room.id} ${furnished}`).toBeGreaterThan(0)
      }
  })

  it.each(types)('$id: a wall cabinet hangs beside the kitchen window, never over it', (type) => {
    const cabinets = interiorParts(type).filter((p) => p.room === 'kitchen' && p.mat === 'wood' && p.y0 === 1.5)
    expect(cabinets.length).toBeGreaterThan(0)
    for (const c of cabinets)
      for (const w of type.windows) {
        const r = roomRect(w)
        const inFront = w.wallAxis === 'x' ? { ...r, minZ: r.minZ - 0.5, maxZ: r.maxZ + 0.5 } : { ...r, minX: r.minX - 0.5, maxX: r.maxX + 0.5 }
        expect(overlapArea(roomRect(c), inFront), w.id).toBe(0)
      }
  })

  it.each(types)('$id: no slivers of tile are left beside the kitchen window', (type) => {
    const tiles = interiorParts(type).filter((p) => p.mat === 'splash')
    expect(tiles.length).toBeGreaterThan(0)
    for (const t of tiles) expect(Math.max(t.w, t.d)).toBeGreaterThan(0.15)
  })

  it('an empty kitchen keeps the worktop and sink, not the hob or the cabinets', () => {
    const counter = types[0]!.furniture.find((f) => f.id === 'kitchen-counter-n')!
    const bare = furnitureParts(counter, false)
    expect(bare.some((p) => p.mat === 'granite')).toBe(true)
    expect(bare.some((p) => p.mat === 'steel')).toBe(true)
    expect(bare.some((p) => p.mat === 'cupboard' || p.mat === 'kitchenAccent')).toBe(false)
  })
})

describe('walking in an empty flat', () => {
  it.each(types)('$id: where a loose piece stood, the visitor can now walk', (type) => {
    const nav = navFor(type, false)
    for (const f of type.furniture.filter((f) => ['bed', 'sofa', 'dining'].includes(f.kind))) {
      const middle = { x: f.x + f.w / 2, z: f.z + f.d / 2 }
      expect(hitsSolid(middle, solidRects(type, true), PLAYER_RADIUS), f.id).toBe(true)
      expect(hitsSolid(middle, solidRects(type, false), PLAYER_RADIUS), f.id).toBe(false)
      const end = findPath(nav, startPose(type), middle)!.at(-1)!
      expect(Math.hypot(end.x - middle.x, end.z - middle.z), f.id).toBeLessThan(0.1)
    }
  })

  it.each(types)('$id: when the furniture comes back, the visitor is moved beside it, in the same room', (type) => {
    const nav = navFor(type, true)
    for (const f of type.furniture.filter((f) => ['bed', 'sofa', 'wardrobe'].includes(f.kind))) {
      const p = standNear(nav, { x: f.x + f.w / 2, z: f.z + f.d / 2 })
      expect(hitsSolid(p, nav.solids, PLAYER_RADIUS - 1e-6), f.id).toBe(false)
      const r = roomRect(type.rooms.find((r) => r.id === f.room)!)
      expect(p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ, f.id).toBe(true)
    }
    const free = startPose(type)
    expect(standNear(nav, free)).toEqual({ x: free.x, z: free.z })
  })

  it.each(types)('$id: room viewpoints stay inside the room', (type) => {
    for (const room of type.rooms) {
      const v = viewpoint(type, room.id, false)
      const r = roomRect(room)
      expect(v.x >= r.minX && v.x <= r.maxX && v.z >= r.minZ && v.z <= r.maxZ, room.id).toBe(true)
    }
  })

  it.each(types)('$id: only pieces that are shown throw a shadow', (type) => {
    expect(contactShadows(type, false).length).toBeLessThan(contactShadows(type, true).length)
  })
})

describe('daylight map', () => {
  it.each(types)('$id: light comes from the windows and fades into the flat', (type) => {
    const map = bakeDaylight(type)
    expect(map.amount.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true)
    const at = (x: number, z: number) => map.amount[Math.floor((z - map.minZ) / map.cell) * map.cols + Math.floor((x - map.minX) / map.cell)]!
    const bed = type.rooms.find((r) => r.id === 'bed1')!
    const w = type.windows.find((w) => w.room === 'bed1' && w.width >= 1.2)!
    const cx = w.x + w.w / 2
    const cz = w.z + w.d / 2
    const near = w.faces === '-z' ? at(cx, bed.z + 0.5) : at(bed.x + 0.5, cz)
    const passage = type.rooms.find((r) => r.kind === 'passage')!
    expect(near).toBeGreaterThan(at(passage.x + passage.w / 2, passage.z + passage.d / 2) + 0.15)
    expect(near).toBeGreaterThan(at(bed.x + bed.w - 0.3, bed.z + bed.d - 0.3))
  })
})

describe('the address of the empty view', () => {
  it('says so only when the flat is empty, and keeps everything else', () => {
    expect(viewSearch('', true)).toBe('')
    expect(viewSearch('', false)).toBe('?furnished=no')
    expect(viewSearch('?quality=full', false)).toBe('?quality=full&furnished=no')
    expect(viewSearch('?furnished=no&quality=full', true)).toBe('?quality=full')
    expect(viewSearch('?furnished=no', false)).toBe('?furnished=no')
  })
})
