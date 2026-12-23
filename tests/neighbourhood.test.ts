import { describe, expect, it } from 'vitest'
import { HOUSES, PONDS, RAILWAY, RIVER, SHEDS } from '../src/three/neighbourhood'
import { PLATE_L } from '../src/three/layout'
import { PAVING, ROAD, SIDE_ROAD, TREES, corners, insidePolygon, offSideRoad } from '../src/three/site'
import { houseStyle, townGeometry } from '../src/three/streetTown'

describe('neighbourhood, from the satellite map', () => {
  it('has the railway across the road, about 60 m from flats D and E', () => {
    const gap = RAILWAY.z - RAILWAY.width / 2 - PLATE_L / 2
    expect(gap).toBeGreaterThan(55)
    expect(gap).toBeLessThan(67)
    expect(RAILWAY.tracks).toBe(4)
  })

  it('has the river behind the block, about 400 m away', () => {
    const nearest = Math.min(...RIVER.slice(0, 2).map((p) => Math.hypot(p.x, p.z)))
    expect(nearest).toBeGreaterThan(380)
    for (const p of RIVER) expect(p.z).toBeLessThan(0)
  })

  it('keeps houses and sheds off the complex, the roads, the railway and the ponds', () => {
    expect(HOUSES.length).toBeGreaterThan(300)
    for (const h of [...HOUSES, ...SHEDS])
      for (const c of corners({ ...h, turn: h.turn })) {
        const where = `${c.x.toFixed(0)}, ${c.z.toFixed(0)}`
        expect(insidePolygon(c, PAVING), where).toBe(false)
        expect(Math.abs(c.z - ROAD.z), where).toBeGreaterThan(ROAD.width / 2)
        expect(Math.abs(c.z - RAILWAY.z), where).toBeGreaterThan(RAILWAY.width / 2)
        if (c.z < ROAD.z && c.z > SIDE_ROAD.z - SIDE_ROAD.length / 2) expect(offSideRoad(c), where).toBeGreaterThan(SIDE_ROAD.width / 2)
        for (const p of PONDS) expect(insidePolygon(c, p), where).toBe(false)
      }
  })

  it('keeps trees off the railway, the water and the houses', () => {
    const near = HOUSES.map((h) => ({ ...h, w: h.w + 1, d: h.d + 1 }))
    for (const t of TREES) {
      const where = `tree at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`
      expect(Math.abs(t.z - RAILWAY.z), where).toBeGreaterThan(RAILWAY.width / 2)
      for (const p of [...PONDS, RIVER]) expect(insidePolygon(t, p), where).toBe(false)
      for (const h of near) if (Math.hypot(h.cx - t.x, h.cz - t.z) < 12) expect(insidePolygon(t, corners(h)), where).toBe(false)
    }
  })

  it('draws houses with varied roofs inside the triangle budget', () => {
    expect(new Set(HOUSES.map((_, i) => houseStyle(i).roof)).size).toBeGreaterThan(1)
    expect(new Set(HOUSES.map((_, i) => houseStyle(i).wall)).size).toBeGreaterThan(5)
    expect(townGeometry(false).index!.count / 3).toBeLessThan(42000)
    expect(townGeometry(true).index!.count / 3).toBeLessThan(18000)
  })
})
