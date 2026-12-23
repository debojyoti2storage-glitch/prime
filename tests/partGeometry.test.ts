import { describe, expect, it } from 'vitest'
import type { Part } from '../src/lib/interior'
import { buildMeshes } from '../src/three/partGeometry'

const wall = (x: number, w: number, y0 = 0, y1 = 2.8): Part => ({ x, z: 0, w, d: 0.2, y0, y1, mat: 'wall', layer: 'wall' })
/** Area of all faces that look along x. */
function areaAlongX(parts: Part[]): number {
  const g = buildMeshes(parts).get('wall')!
  const p = g.getAttribute('position')
  const n = g.getAttribute('normal')
  let area = 0
  for (let i = 0; i < p.count; i += 3) {
    if (Math.abs(n.getX(i)) < 0.9) continue
    const [ay, az, by, bz] = [p.getY(i + 1) - p.getY(i), p.getZ(i + 1) - p.getZ(i), p.getY(i + 2) - p.getY(i), p.getZ(i + 2) - p.getZ(i)]
    area += Math.abs(ay * bz - az * by) / 2
  }
  return area
}

describe('pieces of wall', () => {
  it('show no sides where they meet, only at the ends of the wall', () => {
    expect(areaAlongX([wall(0, 1), wall(1, 1)])).toBeCloseTo(2 * 0.2 * 2.8, 1)
  })

  it('keep the part of a side that a window opening leaves in view', () => {
    // 1.35 m high opening between a low and a high piece.
    const parts = [wall(0, 1), wall(1, 1.2, 0, 0.9), wall(1, 1.2, 2.25, 2.8), wall(2.2, 1)]
    expect(areaAlongX(parts)).toBeCloseTo(2 * 0.2 * 2.8 + 2 * 0.2 * 1.35, 1)
  })
})
