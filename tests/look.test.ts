import { describe, expect, it } from 'vitest'
import { unitTypesFile } from '../src/data'
import { furnitureParts } from '../src/lib/furniture'
import { overlapArea, roomRect } from '../src/lib/geometry'
import { accentLamps, cutAt, interiorParts } from '../src/lib/interior'

const types = unitTypesFile.types
const papers = (parts: ReturnType<typeof interiorParts>) => parts.filter((p) => p.mat.startsWith('paper'))

describe('the look of a furnished flat', () => {
  it.each(types)('$id: wallpaper behind every bed and behind the sofa, clear of windows and doors', (type) => {
    const paper = papers(interiorParts(type))
    for (const item of type.furniture.filter((f) => f.kind === 'bed' || f.kind === 'sofa')) {
      const near = { minX: item.x - 0.02, minZ: item.z - 0.02, maxX: item.x + item.w + 0.02, maxZ: item.z + item.d + 0.02 }
      expect(paper.some((p) => p.room === item.room && overlapArea(roomRect(p), near) > 0), item.id).toBe(true)
    }
    for (const p of paper)
      for (const o of [...type.windows.map((w) => ({ ...w, y0: 2.25 - w.height, y1: 2.25 })), ...type.doors.map((d) => ({ ...d, y0: 0, y1: d.height }))]) {
        const front = { minX: o.x - 0.02, minZ: o.z - 0.02, maxX: o.x + o.w + 0.02, maxZ: o.z + o.d + 0.02 }
        expect(overlapArea(roomRect(p), front) > 1e-6 && p.y0 < o.y1 && p.y1 > o.y0, `${p.room} ${o.id}`).toBe(false)
      }
  })

  it.each(types)('$id: a warm lamp stands in the living room and every bedroom, inside its own room', (type) => {
    const lamps = accentLamps(type)
    expect(lamps.length).toBeLessThanOrEqual(10)
    for (const room of type.rooms.filter((r) => r.kind === 'living' || r.kind === 'bedroom')) expect(lamps.some((l) => l.room === room.id), room.id).toBe(true)
    for (const l of lamps) expect(l.x >= l.rect.minX && l.x <= l.rect.maxX && l.z >= l.rect.minZ && l.z <= l.rect.maxZ, l.room).toBe(true)
  })

  it.each(types)('$id: cupboards seen from above are open boxes with clothes, not solid blocks', (type) => {
    for (const item of type.furniture.filter((f) => f.kind === 'wardrobe')) {
      const top = cutAt(furnitureParts(item), 1.4).filter((p) => p.y1 > 1.2)
      expect(top.reduce((sum, p) => sum + p.w * p.d, 0), item.id).toBeLessThan(item.w * item.d * 0.9)
      expect(new Set(top.map((p) => p.mat)).size, item.id).toBeGreaterThan(4)
    }
  })

  it.each(types)('$id: the empty flat has none of it', (type) => {
    const parts = interiorParts(type, false)
    expect(papers(parts)).toEqual([])
    for (const mat of ['tv', 'rug', 'printRust', 'printSage', 'printTeal'] as const) expect(parts.some((p) => p.mat === mat), mat).toBe(false)
  })
})
