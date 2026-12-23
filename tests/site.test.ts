import { describe, expect, it } from 'vitest'
import { PLATE_L, PLATE_W } from '../src/three/layout'
import {
  BLOCKS, DRIVES, GATE, GATE_LEAVES, LAWN, PALMS, PAVING, PILLAR, ROAD, SIDE_ROAD, TREES, WALLS, WALL_Z, blockVolumes, corners, insidePolygon, offSideRoad,
} from '../src/three/site'

const block = (n: number) => BLOCKS.find((b) => b.number === n)!

describe('site around Block 2B', () => {
  it('shows blocks 1 to 4, and not 5 and 7, which are on hold', () => {
    expect(BLOCKS.map((b) => b.number)).toEqual([1, 2, 3, 4])
  })

  it('gives each block the floors written on the site plan', () => {
    expect(BLOCKS.map((b) => b.floors)).toEqual([4, 9, 8, 8])
  })

  it('keeps the other blocks clear of ours, of the road and of the lawn', () => {
    for (const b of BLOCKS)
      for (const v of blockVolumes(b))
        for (const c of corners(v)) {
          expect(Math.abs(c.x) < PLATE_W / 2 + 4 && Math.abs(c.z) < PLATE_L / 2 + 4, `block ${b.number}`).toBe(false)
          expect(c.z, `block ${b.number}`).toBeLessThan(WALL_Z)
          expect(insidePolygon(c, LAWN), `block ${b.number}`).toBe(false)
        }
  })

  it('has the road outside the wall, on the D/E side of the building', () => {
    expect(WALL_Z).toBeGreaterThan(PLATE_L / 2)
    expect(ROAD.z - ROAD.width / 2).toBeGreaterThanOrEqual(WALL_Z)
    for (const w of WALLS.filter((w) => w.alongRoad)) expect(w.cz).toBe(WALL_Z)
  })

  it('has the main gate beside our building, towards Block 2, with nothing across it', () => {
    const block2 = Math.max(...blockVolumes(block(2)).flatMap(corners).map((c) => c.x))
    expect(GATE.x - GATE.width / 2).toBeGreaterThan(block2 - 1)
    expect(GATE.x + GATE.width / 2).toBeLessThanOrEqual(-PLATE_W / 2 + 0.5)
    for (const w of WALLS.filter((w) => w.alongRoad))
      expect(w.cx + w.w / 2 <= GATE.x - GATE.width / 2 || w.cx - w.w / 2 >= GATE.x + GATE.width / 2).toBe(true)
  })

  it('puts the ten shops of Block 2 on the ground floor, facing the road', () => {
    const { shops } = block(2)
    expect(shops).toHaveLength(10)
    const front = Math.max(...blockVolumes(block(2)).flatMap(corners).map((c) => c.z))
    for (const s of shops!) expect(Math.abs(s.z - front)).toBeLessThan(0.5)
  })

  it('keeps trees and palms off the roads, the internal roads, the buildings and the gateway', () => {
    const volumes = BLOCKS.flatMap(blockVolumes)
    for (const t of [...TREES, ...PALMS]) {
      const where = `tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`
      expect(Math.abs(t.z - ROAD.z), where).toBeGreaterThan(ROAD.width / 2 + 1)
      if (t.z < ROAD.z) expect(offSideRoad(t), where).toBeGreaterThan(SIDE_ROAD.width / 2 + 1)
      for (const d of DRIVES) expect(insidePolygon(t, d), where).toBe(false)
      for (const v of volumes) expect(insidePolygon(t, corners(v)), where).toBe(false)
      expect(Math.abs(t.x) < PLATE_W / 2 && Math.abs(t.z) < PLATE_L / 2, where).toBe(false)
      expect(Math.abs(t.x - GATE.x) < GATE.width / 2 + PILLAR.w && Math.abs(t.z - WALL_Z) < 8, where).toBe(false)
    }
    for (const p of PALMS) expect(p.z).toBeLessThan(WALL_Z)
  })

  it('has the gate leaves hung on the pillars, open inwards, with the way between them free', () => {
    const free = GATE_LEAVES.map((g) => corners(g).map((c) => c.x))
    expect(Math.min(...free[1]!) - Math.max(...free[0]!)).toBeGreaterThan(6)
    for (const c of GATE_LEAVES.flatMap(corners)) {
      expect(c.z).toBeLessThan(WALL_Z + 0.2)
      expect(Math.abs(c.x - GATE.x)).toBeLessThanOrEqual(GATE.width / 2 + 0.05)
    }
  })

  it('keeps the blocks and the internal roads clear of each other and inside the complex', () => {
    const inside = (p: { x: number; z: number }) => insidePolygon({ x: p.x, z: Math.min(p.z, WALL_Z - 0.01) }, PAVING)
    for (const v of BLOCKS.flatMap(blockVolumes))
      for (const c of corners(v)) {
        expect(inside(c)).toBe(true)
        for (const d of DRIVES) expect(insidePolygon(c, d), `corner ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`).toBe(false)
      }
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      for (const d of DRIVES) expect(insidePolygon({ x: (x * PLATE_W) / 2, z: (z * PLATE_L) / 2 }, d)).toBe(false)
  })

  it('brings Uttarpara Road up to New Chord Road, clear of Block 1', () => {
    const end = SIDE_ROAD.z + (Math.cos(SIDE_ROAD.turn) * SIDE_ROAD.length) / 2
    expect(end).toBeGreaterThan(ROAD.z - ROAD.width / 2)
    expect(end).toBeLessThan(ROAD.z)
    for (const c of blockVolumes(block(1)).flatMap(corners)) expect(offSideRoad(c)).toBeGreaterThan(SIDE_ROAD.width / 2)
  })
})
