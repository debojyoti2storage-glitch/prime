// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { BENCHES, FLOWERS, ROUND, onWalk } from '../src/three/garden'
import { HARD, ROAD_EDGES, onRoad } from '../src/three/grounds'
import { PLATE_L, PLATE_W } from '../src/three/layout'
import { HOUSES, PONDS, RAILWAY, RIVER, SHEDS } from '../src/three/neighbourhood'
import { corners, insidePolygon, seeded, type Point, type Volume } from '../src/three/plane'
import { COURT_GROUND, PLAY } from '../src/three/play'
import { BAY_BEDS, BLOCKS, BOUNDARY, CAR_SHEDS, DRIVES, GATE, ISLE, PALMS, PAVING, PLAYGROUND, PLOT7, ROAD, SIDE_ROAD, SUBSTATION, WALL_Z, blockVolumes, fromEdge, offSideRoad } from '../src/three/site'
import type { Plant } from '../src/three/trees'

const planted = (() => {
  const rand = seeded(11)
  const out: (Point & { s: number })[] = []
  for (const [x, z] of [[-55, -14], [-48.5, -15.6], [-45.4, -21], [-37.2, -24.6], [-31.6, -27.4], [-28.9, -16], [-21.3, -38]] as const) out.push({ x, z, s: 0.7 })
  for (const [x, z] of [[-6, -50], [6, -54], [17, -47], [0, -67], [14, -64], [-10, -58], [-3, -80], [10, -78]] as const) out.push({ x, z, s: 0.95 })
  for (const [x, z] of [[-34, 59], [-29, 44], [8, 59], [-13, 60]] as const) out.push({ x, z, s: 0.5 })
  const walls = [...HOUSES, ...SHEDS].map((h) => ({ at: h, reach: Math.hypot(h.w, h.d) / 2 + 3, box: corners({ ...h, w: h.w + 3, d: h.d + 3 }) }))
  const tight = [...HOUSES, ...SHEDS].map((h) => ({ at: h, reach: Math.hypot(h.w, h.d) / 2 + 1, box: corners({ ...h, w: h.w + 1.2, d: h.d + 1.2 }) }))
  const blocked = (p: Point, close = false) =>
    insidePolygon(p, PAVING) ||
    (Math.abs(p.x) < PLATE_W / 2 + 12 && Math.abs(p.z) < PLATE_L / 2 + 12) ||
    Math.abs(p.z - ROAD.z) < ROAD.width / 2 + 5 ||
    Math.abs(p.z - RAILWAY.z) < RAILWAY.width / 2 + 3 ||
    insidePolygon(p, PLOT7) ||
    (p.x > 0 && p.x < 75 && p.z > -25 && p.z < ROAD.z) ||
    (p.z < ROAD.z && offSideRoad(p) < SIDE_ROAD.width / 2 + 4) ||
    [...PONDS, RIVER].some((w) => insidePolygon(p, w)) ||
    (close ? tight : walls).some((w) => Math.hypot(w.at.cx - p.x, w.at.cz - p.z) < w.reach && insidePolygon(p, w.box))
  const scatter = (count: number, x0: number, z0: number, x1: number, z1: number, size = 1) => {
    for (let i = 0; i < count; i++) {
      const p = { x: x0 + rand() * (x1 - x0), z: z0 + rand() * (z1 - z0) }
      const s = (0.65 + rand() * 0.6) * size
      if (!blocked(p)) out.push({ ...p, s })
    }
  }
  scatter(26, 14, -95, 120, 18)
  scatter(60, -98, 62, 98, 79, 0.6)
  scatter(30, 60, 101, 232, 128)
  scatter(26, 20, 130, 230, 300)
  scatter(150, -430, 101, 430, 330, 0.85)
  scatter(50, -430, -330, -200, -170, 1.3)
  scatter(30, -340, -90, -130, 80)
  scatter(16, -110, -170, 60, -100)

  const woods: (Point & { s: number })[] = []
  const plant = (x: number, z: number, s: number) => {
    if (!blocked({ x, z })) woods.push({ x, z, s })
  }
  const clumps = (count: number, x0: number, z0: number, x1: number, z1: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const [cx, cz] = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)]
      const n = 6 + Math.floor(rand() * 9)
      for (let k = 0; k < n; k++) {
        const [a, r] = [rand() * Math.PI * 2, rand() * spread]
        plant(cx + Math.cos(a) * r * 1.5, cz + Math.sin(a) * r, 0.75 + rand() * 0.75)
      }
    }
  }
  clumps(16, 78, -80, 330, 14, 13)
  clumps(10, 34, -104, 84, -34, 8)
  clumps(10, 80, -30, 124, 14, 8)
  clumps(12, 110, -40, 260, 16, 12)
  clumps(18, 60, -330, 420, -110, 18)
  clumps(12, -190, -210, 40, -112, 14)
  clumps(14, -430, -260, -200, -60, 18)
  clumps(12, 90, 100, 430, 330, 16)
  clumps(12, -430, 100, -60, 330, 12)
  for (const [count, x0, z0, x1, z1] of [[260, -190, 100, 62, 190], [260, -340, -82, -134, 80], [90, -98, 62, 98, 80]] as const)
    for (let i = 0; i < count; i++) {
      const p = { x: x0 + rand() * (x1 - x0), z: z0 + rand() * (z1 - z0) }
      if (!blocked(p, true)) woods.push({ ...p, s: 0.55 + rand() * 0.45 })
    }
  for (let x = -430; x < 430; x += 8 + rand() * 9)
    if (Math.abs(x) > 100) for (const z of [ROAD.z - 11 - rand() * 3, ROAD.z + 11 + rand() * 3]) if (rand() < 0.72) plant(x, z, 0.7 + rand() * 0.4)
  scatter(32, -110, 40, 110, 63, 0.72)
  const paved = [...DRIVES, ...CAR_SHEDS.map((s) => corners({ ...s, w: s.w + 1, d: s.d + 1 }))]
  const clear = (p: Point) => fromEdge(p) > 2 && !insidePolygon(p, PLAYGROUND) && !paved.some((d) => insidePolygon(p, d))
  return { trees: out.filter(clear), woods: woods.filter(clear) }
})()
const mm = (v: number) => Math.round(v * 1000) / 1000
const TREES = planted.trees.map((t) => ({ x: mm(t.x), z: mm(t.z), s: mm(t.s) }))

const toLine = (p: Point, a: Point, b: Point) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz)
}
const toShape = (p: Point, shape: Point[]) => Math.min(...shape.map((a, i) => toLine(p, a, shape[(i + 1) % shape.length]!)))
const toRoad = (p: Point) => Math.min(...ROAD_EDGES.map((l) => toShape(p, l)))

const pick = <T,>(list: readonly T[], i: number) => list[((i % list.length) + list.length) % list.length]!
const volumes = BLOCKS.flatMap(blockVolumes)
const built: Point[][] = [...[...volumes, SUBSTATION, ...CAR_SHEDS].map(corners), ...HARD, PLAY, COURT_GROUND, ...[{ ...ROUND, w: 3.8, d: 3.8, turn: 0 }, ...BENCHES.map((b) => ({ ...b, w: 1.9, d: 0.7 }))].map(({ x, z, ...b }) => corners({ cx: x, cz: z, ...b }))]
const isFree = (p: Point, room: number, road = room) =>
  p.x < 17.9 &&
  insidePolygon(p, BOUNDARY) &&
  fromEdge(p) > Math.min(0.55, room) &&
  !onRoad(p) &&
  toRoad(p) > road &&
  !onWalk(p, room) &&
  !(Math.abs(p.x - GATE.x) < GATE.width / 2 + 2.6 && p.z > WALL_Z - 4) &&
  !built.some((b) => insidePolygon(p, b) || toShape(p, b) < room)

interface Spot extends Point { s: number;  turn: number }
function beside(out: number, step: number, from = 0): Spot[] {
  const spots: Spot[] = []
  for (const loop of ROAD_EDGES) {
    let [s, next] = [0, from]
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length]!
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l]
      const side = onRoad({ x: (a.x + b.x) / 2 - uz * 0.05, z: (a.z + b.z) / 2 + ux * 0.05 }) ? -1 : 1
      for (; next < s + l; next += step) {
        const t = next - s
        const p = { x: a.x + ux * t - uz * out * side, z: a.z + uz * t + ux * out * side }
        if (!onRoad(p) && toRoad(p) > out * 0.93) spots.push({ ...p, s: next, turn: Math.atan2(uz, ux) })
      }
      s += l
    })
  }
  return spots
}

const PETALS = ['#d8452a', '#d9578f', '#e0a326', '#f0e6d4', '#b8418c']
const rand = seeded(77)
rand()
const shrub = (p: Point, w: number, h: number, i: number, petals?: string): Plant => ({ x: p.x, z: p.z, size: [w, h * (0.9 + rand() * 0.2), w], tone: ((i * 3) % 7) / 7, bloom: petals ? 0.42 : 0, petals: petals ?? '#ffffff' })
const clearOfFlowers = (p: Point, room: number) => !FLOWERS.some((f) => Math.abs(f.x - p.x) < room && Math.abs(f.z - p.z) < room)

const along = (v: Volume, out: number, step: number): (Point & { s: number; long: number })[] => {
  const c = corners({ ...v, w: v.w + out * 2, d: v.d + out * 2 })
  return c.flatMap((a, i) => {
    const b = c[(i + 1) % 4]!
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    return Array.from({ length: Math.floor(long / step) }, (_, k) => ({ x: a.x + ((b.x - a.x) * (k + 0.5) * step) / long, z: a.z + ((b.z - a.z) * (k + 0.5) * step) / long, s: (k + 0.5) * step, long }))
  })
}

const inWall = (out: number, step: number): (Point & { s: number })[] =>
  BOUNDARY.flatMap((a, i) => {
    const b = BOUNDARY[(i + 1) % BOUNDARY.length]!
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    const [ux, uz] = [(b.x - a.x) / long, (b.z - a.z) / long]
    return Array.from({ length: Math.floor(long / step) }, (_, k) => ({ x: a.x + ux * (k + 0.5) * step + uz * out, z: a.z + uz * (k + 0.5) * step - ux * out, s: (k + 0.5) * step }))
  }).filter((p) => insidePolygon(p, BOUNDARY))

const BEDS: Plant[] = [
  ...beside(0.75, 1.08).filter((p) => isFree(p, 0.42, 0.6) && clearOfFlowers(p, 0.6)).map((p, i) => (p.s % 15 < 9 ? shrub(p, 0.5, 0.52, i) : shrub(p, 0.46, 0.58, i, pick(PETALS, Math.floor(p.s / 15))))),
  ...beside(1.75, 1.9, 0.6).filter((p) => isFree(p, 0.6) && clearOfFlowers(p, 0.9)).map((p, i) => shrub(p, 0.74, 1.05, i, p.s % 26 < 4 ? pick(PETALS, Math.floor(p.s / 26) + 2) : undefined)),
  ...volumes.flatMap((v) => along(v, 0.95, 1.35).filter((p) => Math.abs(p.s - p.long / 2) > 1.4 && volumes.every((o) => !insidePolygon(p, corners(o)) && toShape(p, corners(o)) > 0.85) && toRoad(p) > 2.3 && !onRoad(p) && !onWalk(p, 0.5) && !HARD.some((h) => insidePolygon(p, h)) && fromEdge(p) > 1.4)).map((p, i) => shrub(p, 0.6, 0.8, i, p.s % 11 < 2.8 ? pick(PETALS, i >> 2) : undefined)),
  ...inWall(0.85, 1.25).filter((p) => isFree(p, 0.5, 1.2)).map((p, i) => shrub(p, 0.66, 1.25, i, p.s % 17 < 3 ? pick(PETALS, Math.floor(p.s / 17) + 1) : undefined)),
  ...[[0.62, 7, 0.55, 2], [1.15, 12, 0.4, 0]].flatMap(([r, n, h, c]) => Array.from({ length: n! }, (_, i) => shrub({ x: ISLE.x + Math.cos((i / n!) * 6.283) * r!, z: ISLE.z + Math.sin((i / n!) * 6.283) * r! }, 0.36, h!, i, PETALS[c!]))),
]

BEDS.push(...BAY_BEDS.flatMap((b, k) => [-1.9, -1, 1, 1.9].map((d, i) => shrub({ x: b.x, z: b.z + d }, 0.62, 0.7, i, i % 3 ? undefined : pick(PETALS, k)))))

const apart = (p: Point, others: Point[], room: number) => others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > room)

const GARDEN_TREES: (Point & { s: number; kind: number })[] = (() => {
  const out: (Point & { s: number; kind: number })[] = []
  const grow = (p: Point, kind: number, s: number, room: number) => {
    if (apart(p, [...out, ...TREES], room)) out.push({ ...p, kind, s })
  }
  for (const p of inWall(1.9, 3.3)) if (p.x < -101 && p.z > -18 && isFree(p, 1.1, 2)) grow(p, 3, 0.8, 3)
  const shade = [1, 0, 4, 2, 0, 1, 2, 4]
  for (let z = -98; z < 23; z += 3.1)
    for (let x = -112; x < 20; x += 3.1) {
      const p = { x: x + rand() * 1.6, z: z + rand() * 1.6 }
      if (isFree(p, 2.7, 2.4) && fromEdge(p) > 2.5 && !volumes.some((v) => toShape(p, corners(v)) < 4)) grow(p, pick(shade, out.length), 0.62 + rand() * 0.14, 9)
    }
  for (let z = -64; z < -24; z += 2.9)
    for (let x = -126; x < -76; x += 2.9) {
      const p = { x: x + rand() * 1.5, z: z + rand() * 1.5 }
      const road = offSideRoad(p) - SIDE_ROAD.width / 2
      if (!insidePolygon(p, BOUNDARY) && p.x > SIDE_ROAD.x && road > 3.2 && fromEdge(p) > 3.2 && (road < 6.5 || fromEdge(p) < 5.5 || p.z < -57)) grow(p, pick([0, 2, 0, 1, 2], out.length), 0.85 + rand() * 0.3, 7)
    }
  return out
})()

const GARDEN_PALMS: (Point & { h: number })[] = (() => {
  const out: (Point & { h: number })[] = [{ x: ISLE.x, z: ISLE.z, h: 3.4 }, ...BAY_BEDS.map((b) => ({ ...b, h: 3.8 }))]
  const taken = () => [...out, ...GARDEN_TREES, ...TREES, ...PALMS]
  for (const p of beside(1.5, 8.5, 3)) if (isFree(p, 0.95, 1.3) && volumes.every((v) => toShape(p, corners(v)) > 1.9) && apart(p, taken(), 3.1)) out.push({ x: p.x, z: p.z, h: 4.6 + rand() * 1.5 })
  for (const p of beside(1.55, 8.5, 7.2)) if (isFree(p, 0.8, 1.3) && apart(p, taken(), 2.4)) out.push({ x: p.x, z: p.z, h: 2.3 + rand() * 0.7 })
  return out
})()

const LAMPS: Point[] = [{ x: ISLE.x + 1, z: ISLE.z + 0.9 }, ...beside(0.34, 11, 5).filter((p) => isFree(p, 0.3, 0.25))]


export const woods = { trees: TREES.map((t) => [t.x, t.z, t.s]), woods: planted.woods.map((t) => [mm(t.x), mm(t.z), mm(t.s)]) }
export const plants = {
  beds: BEDS.map((b) => [mm(b.x), mm(b.z), ...b.size.map(mm), mm(b.tone), b.bloom ? b.petals : 0]),
  trees: GARDEN_TREES.map((t) => [mm(t.x), mm(t.z), mm(t.s), t.kind]),
  palms: GARDEN_PALMS.map((t) => [mm(t.x), mm(t.z), mm(t.h)]),
  lamps: LAMPS.map((t) => [mm(t.x), mm(t.z)]),
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  for (const [name, list] of Object.entries({ woods, planted: plants })) writeFileSync(`src/three/${name}.json`, JSON.stringify(list) + '\n')
