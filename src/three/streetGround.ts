// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import type { GroundKind } from './groundTextures'
import { HOUSES, PONDS, RAILWAY, RIVER, SHEDS } from './neighbourhood'
import { corners, type Point } from './plane'
import { HARD, ROAD_EDGES } from './grounds'
import { APRONS, LAWN, PAVING, PLAYGROUND, PLOT7, ROAD, SIDE_ROAD, WALL_Z } from './site'
import { BED, FOOTPATHS, FOOTPATH_HEIGHT, SHOULDER } from './streetLayout'
import type { Tree } from './treesLayout'

type Piece = [Point[], number, Point[][]?]
const area = (x: number, z: number, w: number, d: number): Point[] => corners({ cx: x, cz: z, w, d, turn: 0 })

export const PIECES: Record<GroundKind | 'land' | 'water', Piece[]> = {
  land: [[area(0, 0, 2400, 2400), -0.2]],
  grass: [[PAVING, 0], [LAWN, 0.07], [PLAYGROUND, -0.12], [area((BED.x0 + BED.x1) / 2, (BED.z0 + BED.z1) / 2, BED.x1 - BED.x0, BED.z1 - BED.z0), 0.1]],
  earth: [...HOUSES.map((h): Piece => [corners({ ...h, w: h.w + 3.6, d: h.d + 4.4, turn: h.turn * 1.6 }), -0.15]), [area(0, ROAD.z, 1000, ROAD.width + 5), -0.07]],
  water: [...PONDS, RIVER].map((p): Piece => [p, -0.14]),
  track: [[area(0, RAILWAY.z, 1000, RAILWAY.width), -0.1]],
  paver: [...HARD.map((p): Piece => [p, 0.025]), [PLOT7, 0.01],
    [area(18.475, (WALL_Z - 49) / 2, 1.3, WALL_Z + 49), 0.005],
    [area(SHOULDER.x, SHOULDER.z, SHOULDER.w, SHOULDER.d), 0.02], ...FOOTPATHS.map((f): Piece => [area(f.x, f.z, f.w, f.d), FOOTPATH_HEIGHT])],
  drive: [
    [ROAD_EDGES[0]!, 0.05, ROAD_EDGES.slice(1)],
    [area(22.3, -13, 5.6, 76), 0.05],
    [area(22.3, WALL_Z + 1, 5.6, 2.1), 0.045],
    ...APRONS.map((p): Piece => [p, 0.045]),
  ],
  asphalt: [
    [corners({ cx: SIDE_ROAD.x, cz: SIDE_ROAD.z, w: SIDE_ROAD.width, d: SIDE_ROAD.length, turn: -SIDE_ROAD.turn }), -0.03],
  ],
  road: [[area(0, ROAD.z, 1000, ROAD.width), 0.02]],
}

export function groundGeometry(kind: keyof typeof PIECES): THREE.BufferGeometry {
  const middle = kind === 'road' ? ROAD.z : kind === 'track' ? RAILWAY.z : 0
  const g = new THREE.BufferGeometry()
  const [position, normal, uv, index]: number[][] = [[], [], [], []]
  for (const [outline, y, holes = []] of PIECES[kind]) {
    const start = position!.length / 3
    const ring = (l: Point[], back: boolean) => {
      const flat = l.map((p) => new THREE.Vector2(p.x, -p.z))
      return THREE.ShapeUtils.isClockWise(flat) === back ? flat : flat.reverse()
    }
    const flat = ring(outline, false)
    const inner = holes.map((h) => ring(h, true))
    for (const p of [flat, ...inner].flat()) {
      position!.push(p.x, y, -p.y)
      normal!.push(0, 1, 0)
      uv!.push(p.x, p.y + middle)
    }
    for (const t of THREE.ShapeUtils.triangulateShape(flat, inner)) index!.push(...t.map((i) => start + i))
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position!, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal!, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2))
  g.setIndex(index!)
  g.computeBoundingSphere()
  return g
}

export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z)
  const turn = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x)
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2]!, out[out.length - 1]!, p) >= 0) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

const SHADE_Y = -0.05

export function shadeGeometry(trees: Tree[], sun: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const [position, uv, index]: number[][] = [[], [], []]
  const reach = Math.min(2.2, 1 / Math.max(0.05, sun[1]))
  const [dx, dz] = [-sun[0] * reach, -sun[2] * reach]
  for (const h of [...HOUSES, ...SHEDS]) {
    const foot = corners(h)
    const outline = hull([...foot, ...foot.map((p) => ({ x: p.x + dx * h.h, z: p.z + dz * h.h }))])
    const start = position!.length / 3
    for (const p of outline) {
      position!.push(p.x, SHADE_Y, p.z)
      uv!.push(0.5, 0.5)
    }
    for (let i = 2; i < outline.length; i++) index!.push(start, start + i - 1, start + i)
  }
  const flat = Math.hypot(dx, dz) || 1
  const [ux, uz] = [dx / flat, dz / flat]
  for (const t of trees) {
    const long = (3 + flat * 2.4) * t.s
    const wide = 3.4 * t.s
    const [cx, cz] = [t.x + dx * 3.9 * t.s, t.z + dz * 3.9 * t.s]
    const start = position!.length / 3
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      position!.push(cx + ux * a * long - uz * b * wide, SHADE_Y + 0.02, cz + uz * a * long + ux * b * wide)
      uv!.push((a + 1) / 2, (b + 1) / 2)
    }
    index!.push(start, start + 2, start + 1, start, start + 3, start + 2)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position!, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2))
  g.setIndex(index!)
  g.computeBoundingSphere()
  return g
}
