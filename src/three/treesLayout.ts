// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { GARDEN_PLANTS } from './garden'
import { BEDS, GARDEN_PALMS, GARDEN_TREES } from './grounds'
import { HOUSES, SHEDS } from './neighbourhood'
import { corners, insidePolygon, seeded, type Point } from './plane'
import { planters } from './shops'
import { BLOCKS, PALMS, PLAYGROUND, ROAD, WALLS, WALL_Z } from './site'
import { TREES, WOODS } from './woods'
import { BED } from './streetLayout'
import { plantGeometry, type Plant } from './trees'

export interface Tree extends Point {
  s: number
  kind: number
  turn: number
  tone: number
}

const dress = (list: (Point & { s: number })[], seed: number): Tree[] => {
  const rand = seeded(seed)
  rand()
  return list.map((t) => ({ ...t, s: t.s * (0.88 + rand() * 0.3), kind: Math.floor(rand() * 3) % 2 ? 2 : 0, turn: rand() * Math.PI * 2, tone: rand() }))
}

const isNear = (p: Point) => Math.abs(p.x) < 85 && p.z > -90 && p.z < 66
export const near: Tree[] = [...dress(TREES.filter(isNear), 41), ...dress(GARDEN_TREES, 47).map((t, i) => ({ ...t, kind: GARDEN_TREES[i]!.kind }))]
const HAZY = 180
const distant: Tree[] = dress([...TREES.filter((t) => !isNear(t)), ...WOODS], 43).filter((t, i) => i % 2 === 0 || Math.hypot(t.x, t.z) < HAZY)
const some = distant.filter((_, i) => i % 4 === 0)

export function far(lite: boolean): Tree[] {
  return lite ? some : distant
}

export const BUSHES: Tree[] = (() => {
  const rand = seeded(57)
  const built = [...HOUSES, ...SHEDS].filter((h) => h.cz < 85).map((h) => corners({ ...h, w: h.w + 2.6, d: h.d + 2.6 }))
  const out: Tree[] = []
  const front = ROAD.z + ROAD.width / 2 + 4.4
  for (let z = front; z < 78; z += 2.9)
    for (let x = -112; x < 112; x += 2.6) {
      const [dx, dz, size, turn, tone, gap] = [rand(), rand(), rand(), rand(), rand(), rand()]
      const p = { x: x + (dx - 0.5) * 2.2, z: z + (z === front ? 0 : (dz - 0.5) * 2) }
      if (gap < (z === front ? 0.06 : 0.24) || insidePolygon(p, PLAYGROUND) || built.some((b) => insidePolygon(p, b))) continue
      out.push({ ...p, s: 0.6 + size * size * 0.95, kind: 0, turn: turn * Math.PI * 2, tone })
    }
  for (const w of WALLS.filter((w) => w.low && w.b.x < 0))
    for (let x = w.a.x + 1; x < w.b.x - 0.8; x += 0.95) out.push({ x, z: WALL_Z - 0.65, s: 0.4 + rand() * 0.07, kind: 0, turn: rand() * 0.5 + (rand() < 0.5 ? Math.PI : 0), tone: 0.3 + rand() * 0.3 })
  return out
})()

const WILD_PALMS: [x: number, z: number, h: number][] = [
  [-34, 42.5, 9], [33, 62, 10], [36, 61.4, 8.2], [104, -6, 10], [36, -72, 9.8], [39, -74, 8],
]
export const palms: (Point & { h: number; turn: number })[] = [...PALMS, ...GARDEN_PALMS, ...WILD_PALMS.map(([x, z, h]) => ({ x, z, h }))].map((p, i) => ({ ...p, turn: i * 1.9 }))

export const bedsGeometry = (lite: boolean) => plantGeometry(lite ? BEDS.filter((_, i) => i % 5 < 3) : BEDS, lite)

export function plantingGeometry(lite: boolean): THREE.BufferGeometry {
  const rand = seeded(19)
  const spots: Plant[] = []
  for (let x = BED.x0 + 0.5; x < BED.x1 - 0.4; x += 0.95) spots.push({ x, z: WALL_Z - 0.62, size: [0.62, 1.15 + rand() * 0.12, 0.3], tone: 0.25 + rand() * 0.2 })
  for (let x = BED.x0 + 0.8; x < BED.x1 - 0.6; x += 1.1 + rand() * 1.5) {
    const r = 0.32 + rand() * 0.3
    spots.push({ x, z: BED.z0 + 0.55 + rand() * 0.45, size: [r, r * 1.5, r], tone: 0.4 + rand() * 0.6 })
  }
  for (const [dx, h, bloom] of [[1.9, 2.9, 0.5], [6.6, 2.7, 0], [9.6, 3.1, 0.55], [17.3, 2.8, 0], [19.6, 3.2, 0.5], [22.2, 2.7, 0], [25.4, 3, 0.45]] as const) {
    for (const [ox, k] of [[0, 1], [0.75, 0.86], [-0.7, 0.8]] as const) spots.push({ x: BED.x0 + dx + ox, z: WALL_Z - 0.95, size: [0.72, h * k, 0.5], tone: 0.3 + rand() * 0.4, bloom })
  }
  for (const q of planters(BLOCKS[1]!.shops!)) spots.push({ ...q, size: [0.25, 0.6, 0.22], tone: 0.5, y: 0.55 })
  spots.push(...GARDEN_PLANTS)
  return plantGeometry(lite ? spots.filter((s, i) => (s.size[1] > 2 ? i % 3 < 2 : i % 2 === 0)) : spots, lite)
}
