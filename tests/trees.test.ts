import { describe, expect, it } from 'vitest'
import { HOUSES, PONDS, RAILWAY, RIVER } from '../src/three/neighbourhood'
import { PAVING, ROAD, SIDE_ROAD, WALL_Z, corners, insidePolygon, offSideRoad } from '../src/three/site'
import { far, near, palms, plantingGeometry, type Tree } from '../src/three/treesLayout'
import { SPECIES, farTreeGeometry, palmGeometry, treeGeometry } from '../src/three/trees'

const triangles = (g: { index: { count: number } | null; attributes: Record<string, { count: number }> }) => (g.index?.count ?? g.attributes.position!.count) / 3
const where = (t: Pick<Tree, 'x' | 'z'>) => `tree at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`

describe('trees', () => {
  it('fill the far land, so that it does not look empty', () => {
    expect(far(false).length).toBeGreaterThan(700)
    expect(far(true).length).toBeLessThan(far(false).length * 0.7)
  })

  it('stand clear of roads, railway, water and houses, however far away', () => {
    for (const t of [...far(false), ...palms]) {
      expect(Math.abs(t.z - RAILWAY.z), where(t)).toBeGreaterThan(RAILWAY.width / 2)
      expect(Math.abs(t.z - ROAD.z), where(t)).toBeGreaterThan(ROAD.width / 2 + 1)
      if (t.z < ROAD.z && t.z > SIDE_ROAD.z - SIDE_ROAD.length / 2) expect(offSideRoad(t), where(t)).toBeGreaterThan(SIDE_ROAD.width / 2)
      for (const p of [...PONDS, RIVER]) expect(insidePolygon(t, p), where(t)).toBe(false)
      if (t.z < WALL_Z - 2 || t.z > WALL_Z) expect(insidePolygon(t, PAVING), where(t)).toBe(false)
      for (const h of HOUSES) if (Math.hypot(h.cx - t.x, h.cz - t.z) < 12) expect(insidePolygon(t, corners(h)), where(t)).toBe(false)
    }
  })

  it('come in three kinds near the block, turned and sized differently', () => {
    expect(new Set(near.map((t) => t.kind)).size).toBe(SPECIES.length)
    expect(new Set(near.map((t) => t.turn.toFixed(2))).size).toBeGreaterThan(near.length * 0.8)
    expect(new Set(near.map((t) => t.s.toFixed(2))).size).toBeGreaterThan(8)
  })

  it('stay within the triangle budget', () => {
    for (const lite of [false, true]) {
      const each = SPECIES.map((_, kind) => triangles(treeGeometry(kind, lite)))
      const sum = near.reduce((n, t) => n + each[t.kind]!, 0) + far(lite).length * triangles(farTreeGeometry(lite))
      expect(sum).toBeLessThan(lite ? 36000 : 110000)
      expect(triangles(palmGeometry(lite))).toBeLessThan(lite ? 420 : 1300)
      expect(triangles(plantingGeometry(lite))).toBeLessThan(lite ? 2500 : 9000)
    }
  })

  it('are darker inside and below than on top, and have no broken corners', () => {
    SPECIES.forEach((_, kind) => {
      const g = treeGeometry(kind, false)
      const [p, c, n] = [g.attributes.position!, g.attributes.color!, g.attributes.normal!]
      const tone = { low: [0, 0], high: [0, 0] }
      g.computeBoundingBox()
      const [y0, y1] = [2.5, g.boundingBox!.max.y]
      for (let i = 0; i < p.count; i++) {
        for (const v of [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), c.getX(i)]) expect(Number.isFinite(v)).toBe(true)
        const t = (p.getY(i) - y0) / (y1 - y0)
        const bin = t > 0.75 ? tone.high : t > 0 && t < 0.4 ? tone.low : null
        if (bin) { bin[0]! += c.getY(i); bin[1]! += 1 }
      }
      expect(tone.high[0]! / tone.high[1]!).toBeGreaterThan((tone.low[0]! / tone.low[1]!) * 1.25)
    })
  })

  it('keeps the planted verge inside the wall', () => {
    const g = plantingGeometry(false)
    g.computeBoundingBox()
    expect(g.boundingBox!.max.z).toBeLessThan(WALL_Z)
  })
})
