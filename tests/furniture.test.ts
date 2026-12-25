import { describe, expect, it } from 'vitest'
import { unitTypesFile } from '../src/data'
import { furnitureParts, isSolidFurniture } from '../src/lib/furniture'
import { overlapArea, roomRect } from '../src/lib/geometry'
import { contactShadows, interiorParts } from '../src/lib/interior'
import { buildMeshes, buildShadows } from '../src/three/partGeometry'

const types = unitTypesFile.types

describe('furniture', () => {
  it.each(types)('$id: every part stays on the rectangle its piece has on the plan', (type) => {
    for (const item of type.furniture) {
      const r = roomRect(item)
      for (const p of furnitureParts(item)) {
        const where = `${item.id} ${p.mat}`
        expect(p.w > 0 && p.d > 0 && p.y1 > p.y0, where).toBe(true)
        expect(Math.min(p.x - r.minX, r.maxX - p.x - p.w), where).toBeGreaterThan(-0.03)
        expect(Math.min(p.z - r.minZ, r.maxZ - p.z - p.d), where).toBeGreaterThan(-0.03)
        expect(p.y0, where).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it.each(types)('$id: beds and sofas have rounded cushions', (type) => {
    for (const item of type.furniture.filter((f) => f.kind === 'bed' || f.kind === 'sofa'))
      expect(furnitureParts(item).filter((p) => p.shape && ['soft', 'pillow', 'tufted'].includes(p.shape)).length, item.id).toBeGreaterThan(3)
  })

  it.each(types)('$id: pictures hang on bare wall, above the dollhouse cut, and never block the way', (type) => {
    const pictures = type.furniture.filter((f) => f.kind === 'picture')
    expect(pictures.length).toBeGreaterThan(1)
    for (const p of pictures) {
      expect(isSolidFurniture(p)).toBe(false)
      const r = roomRect(p)
      const near = { minX: r.minX - 0.1, minZ: r.minZ - 0.1, maxX: r.maxX + 0.1, maxZ: r.maxZ + 0.1 }
      for (const o of [...type.windows, ...type.recesses, ...type.doors.map((d) => ({ ...d, w: d.w || 0.1, d: d.d || 0.1 }))])
        expect(overlapArea(near, roomRect(o)), p.id).toBe(0)
      // The wall behind it covers its whole width.
      const back = { '+x': [-0.05, 0], '-x': [0.05, 0], '+z': [0, -0.05], '-z': [0, 0.05] }[p.faces]
      const behind = { minX: r.minX + back[0]!, maxX: r.maxX + back[0]!, minZ: r.minZ + back[1]!, maxZ: r.maxZ + back[1]! }
      const walls = interiorParts(type).filter((w) => w.layer === 'wall' && w.y0 <= 1.4 && w.y1 >= 2.1)
      expect(walls.reduce((sum, w) => sum + overlapArea(behind, roomRect(w)), 0), p.id).toBeGreaterThan(p.w * p.d * 0.95)
      for (const part of furnitureParts(p)) expect(part.y0).toBeGreaterThanOrEqual(1.4)
    }
  })

  it.each(types)('$id: curtains end above a bed that stands against their window', (type) => {
    const curtains = interiorParts(type).filter((p) => p.mat === 'curtain')
    expect(curtains.length).toBeGreaterThan(0)
    const beds = type.furniture.filter((f) => f.kind === 'bed').flatMap((f) => furnitureParts(f))
    for (const c of curtains)
      for (const b of beds)
        expect(overlapArea(roomRect(c), roomRect(b)) > 1e-6 && c.y0 < b.y1 && c.y1 > b.y0, `curtain in ${c.room} through ${b.mat}`).toBe(false)
  })

  it.each(types)('$id: solid pieces have a soft shadow on the floor, things on the wall do not', (type) => {
    expect(contactShadows(type)).toHaveLength(type.furniture.filter((f) => isSolidFurniture(f)).length)
    const g = buildShadows(contactShadows(type))
    expect(g.getAttribute('color').itemSize).toBe(4)
    expect(g.getAttribute('position').count).toBeGreaterThan(0)
  })

  it.each(types)('$id: the 3D shapes are complete: no missing numbers, and light enough for a phone', (type) => {
    for (const [lite, most] of [[false, 150_000], [true, 70_000]] as const) {
      let triangles = 0
      for (const [bucket, g] of buildMeshes(interiorParts(type), lite)) {
        for (const name of ['position', 'normal', 'uv', 'color'])
          expect((g.getAttribute(name).array as Float32Array).every(Number.isFinite), `${bucket} ${name}`).toBe(true)
        triangles += g.getAttribute('position').count / 3
      }
      expect(triangles, lite ? 'lite' : 'full').toBeLessThan(most)
    }
  })
})
