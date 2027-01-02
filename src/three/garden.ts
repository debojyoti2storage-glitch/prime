// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { insidePolygon, type Point } from './plane'
import { ENTRY_WALKS } from './entrances'
import { COURT, COURT_GROUND, PLAY } from './play'
import { BLOCKS, GATE, LAWN, MALL, OPENINGS, PILLAR, PLOT_WALL_END, WALL_Z } from './site'
import { PLINTH } from './stiltLayout'
import type { Lights } from './streetFurniture'
import type { P3, Paint } from './streetKit'
import type { Plant } from './trees'

const PETALS = ['#d9801f', '#c9538a', '#d8b02c', '#b7352f', '#d9cfc0']
const SLABS = ['#b8a58c', '#ad9a81', '#c0ae95']
const [IRON, WOOD, CLAY, STONE] = ['#2f3437', '#8a5f3c', '#a9603f', '#bdb7aa']

const along = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export function inset(shape: Point[], d: number): Point[] {
  const middle = { x: shape.reduce((s, p) => s + p.x, 0) / shape.length, z: shape.reduce((s, p) => s + p.z, 0) / shape.length }
  const lines = shape.map((a, i) => {
    const b = shape[(i + 1) % shape.length]!
    const l = length(a, b)
    let n = { x: -(b.z - a.z) / l, z: (b.x - a.x) / l }
    if ((middle.x - a.x) * n.x + (middle.z - a.z) * n.z < 0) n = { x: -n.x, z: -n.z }
    return { n, c: n.x * a.x + n.z * a.z + d }
  })
  return lines.map((k, i) => {
    const j = lines[(i + lines.length - 1) % lines.length]!
    const det = j.n.x * k.n.z - k.n.x * j.n.z
    return { x: (j.c * k.n.z - k.c * j.n.z) / det, z: (j.n.x * k.c - k.n.x * j.c) / det }
  })
}

export interface Walk { a: Point; b: Point; w: number; y: number }
const ON_LAWN = 0.1
const ON_PAVING = 0.07
const TRIANGLE: Point[] = [{ x: -71.8, z: LAWN[0]!.z }, ...LAWN.slice(1, 4)]
const ring = inset(TRIANGLE, 1.9)
export const ROUND: Point & { r: number } = { x: COURT.x, z: -15, r: 1.7 }
const WAYS_IN: { a: Point; b: Point }[] = [
  { a: { x: ROUND.x, z: -8.85 }, b: { x: ROUND.x, z: ring[1]!.z } },
  { a: { x: -17.2, z: -17.5 }, b: { x: ring[2]!.x, z: -17.5 } },
  { a: { x: -42.6, z: -28.95 }, b: { x: -41.75, z: -27.7 } },
]
const WAY_W = 1.6
export const atGardenWay = (p: Point) => WAYS_IN.some(({ a }) => Math.hypot(a.x - p.x, a.z - p.z) < WAY_W / 2 + 0.75)
const PASSAGE = { x: PLOT_WALL_END + 0.6, from: 21, to: -46 }
const BEHIND_2 = { z: 1.45, from: -79, to: -24.5 }
export const WALKS: Walk[] = [
  ...ring.map((a, i): Walk => ({ a, b: ring[(i + 1) % ring.length]!, w: 1.3, y: ON_LAWN })),
  ...WAYS_IN.map((e): Walk => ({ ...e, w: WAY_W, y: ON_LAWN + 0.01 })),
  { a: { x: ROUND.x, z: ring[1]!.z }, b: { x: ROUND.x, z: ROUND.z + ROUND.r + 0.6 }, w: 1.3, y: ON_LAWN + 0.02 },
  { a: { x: ROUND.x, z: ROUND.z - ROUND.r - 0.6 }, b: { x: ROUND.x, z: COURT_GROUND[2]!.z + 0.65 }, w: 1.3, y: ON_LAWN + 0.01 },
  { a: { x: -35, z: ring[1]!.z }, b: { x: -35, z: PLAY[0]!.z + 0.65 }, w: 1.3, y: ON_LAWN + 0.02 },
  { a: WAYS_IN[2]!.b, b: { x: WAYS_IN[2]!.b.x, z: ring[1]!.z }, w: 1.3, y: ON_LAWN + 0.02 },
  { a: { x: BEHIND_2.from, z: BEHIND_2.z }, b: { x: BEHIND_2.to, z: BEHIND_2.z }, w: 1, y: ON_PAVING },
  { a: { x: -94.9, z: -11.4 }, b: { x: -91.9, z: -12.1 }, w: 1.4, y: ON_PAVING },
  ...ENTRY_WALKS.map((e): Walk => ({ ...e, y: ON_PAVING + 0.03 })),
  { a: { x: PASSAGE.x, z: PASSAGE.from }, b: { x: PASSAGE.x, z: PASSAGE.to }, w: 1.2, y: ON_PAVING },
]

interface Row { a: Point; b: Point; h: number; run?: number; gap?: number }
const line = (x0: number, z0: number, x1: number, z1: number, h: number, run?: number, gap?: number): Row => ({ a: { x: x0, z: z0 }, b: { x: x1, z: z1 }, h, run, gap })
const [side, drive] = OPENINGS as [(typeof OPENINGS)[0], (typeof OPENINGS)[0]]
const shops = BLOCKS[1]!.centre.x
const ROWS: Row[] = [
  ...inset(TRIANGLE, 3).map((a, i, all): Row => ({ a, b: all[(i + 1) % all.length]!, h: 0.5, run: 4, gap: 5.5 })),
  line(LAWN[2]!.x + 0.2, -34.6, LAWN[2]!.x + 0.2, -46.6, 0.7),
  line(PLOT_WALL_END - 0.17, 20, PLOT_WALL_END - 0.17, -44, 0.42, 8, 3),
  line(PLOT_WALL_END + 1.4, 20, PLOT_WALL_END + 1.4, -44, 0.42, 8, 3),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => line(s * (PLINTH.x + 0.38), t * 6.9, s * (PLINTH.x + 0.38), t * 11.9, 0.6))),
  ...[-1, 1].map((s) => line(s * 4.4, -PLINTH.z - 0.9, s * 12, -PLINTH.z - 0.9, 0.6)),
  ...[-1, 1].map((s) => line(s * 4.4, -PLINTH.z - 1.6, s * 12, -PLINTH.z - 1.6, 0.42)),
  line(side.x + side.w / 2 + 2, WALL_Z - 0.75, shops - 4, WALL_Z - 0.75, 0.62),
  line(shops + 4, WALL_Z - 0.75, GATE.x - GATE.width / 2 - PILLAR.w - 1.5, WALL_Z - 0.75, 0.62),
  line(drive.x + drive.w / 2 + 2, WALL_Z - 0.75, 47.5, WALL_Z - 0.75, 0.62),
  line(66, WALL_Z - 0.75, MALL[1]!.x - 1, WALL_Z - 0.75, 0.62),
]

export const onWalk = (p: Point, room = 0) =>
  WALKS.some(({ a, b, w }) => {
    const l = length(a, b)
    const t = ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l
    const off = Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / l
    return t > -room && t < l + room && off < w / 2 + room
  })

export const BENCHES: (Point & { turn: number })[] = [
  ...[-38, -32.3, -46.5, -52].map((x) => ({ x, z: -12.15, turn: Math.PI })),
  ...[-24, -31].map((z) => ({ x: COURT_GROUND[0]!.x - 0.7, z, turn: -Math.PI / 2 })),
  ...[-0.8, 2.4].map((a) => ({ x: ROUND.x + Math.cos(a) * 3.1, z: ROUND.z + Math.sin(a) * 3.1, turn: a + Math.PI / 2 })),
]

export const FLOWERS: Plant[] = [
  ...ROWS.flatMap(({ a, b, h, run, gap = 0 }, row) => {
    const l = length(a, b)
    const n = Math.max(1, Math.round(l / 0.8))
    return Array.from({ length: n }, (_, i) => ({ s: ((i + 0.5) * l) / n, i }))
      .filter(({ s }) => !run || s % (run + gap) < run)
      .map(({ s, i }): Plant => ({ ...along(a, b, s / l), size: [0.36, h * (0.9 + ((i * 7) % 5) * 0.06), 0.3], tone: ((i * 3 + row) % 7) / 7, bloom: 0.45, petals: PETALS[(Math.floor(i / 5) + row) % PETALS.length] }))
      .filter((p) => !onWalk(p, 0.12) && !BENCHES.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.2) && !insidePolygon(p, COURT_GROUND))
  }),
  ...[[0, 1, 1], [0.7, 6, 0.75], [1.3, 11, 0.5]].flatMap(([r, n, h], k) =>
    Array.from({ length: n! }, (_, i): Plant => ({ x: ROUND.x + Math.cos((i / n!) * 6.283) * r!, z: ROUND.z + Math.sin((i / n!) * 6.283) * r!, size: [0.38, h!, 0.38], tone: 0.4, bloom: 0.6, petals: PETALS[k] })),
  ),
]

export const POTS: Point[] = [
  ...[-1, 1].flatMap((s) => [6.35, 12.4, 18.9].flatMap((z) => [-1, 1].map((t) => ({ x: s * (PLINTH.x + 0.38), z: t * z })))),
  ...[-1, 1].flatMap((s) => [-3.8, 3.8].map((x) => ({ x, z: s > 0 ? PLINTH.z + 0.1 : -PLINTH.z - 0.6 })).filter(() => s < 0)),
  ...[4, 8, 12, 16].map((z) => ({ x: -23, z })),
  ...[-7, 7].map((dx) => ({ x: 56.8 + dx, z: MALL[0]!.z + 1.1 })),
]

const everyFew = (a: Point, b: Point, step: number) => {
  const n = Math.max(1, Math.round(length(a, b) / step))
  return Array.from({ length: n + 1 }, (_, i) => along(a, b, i / n))
}
export const GARDEN_LAMPS: Point[] = [
  ...inset(TRIANGLE, 0.95).flatMap((a, i, all) => everyFew(a, all[(i + 1) % all.length]!, 13).slice(0, -1)).filter((p) => !onWalk(p, 0.2) && insidePolygon(p, LAWN)),
  ...everyFew({ x: PLOT_WALL_END + 1.4, z: 10.2 }, { x: PLOT_WALL_END + 1.4, z: -44.8 }, 11),
]

function drawWalk(p: Paint, { a, b, w, y }: Walk) {
  const l = length(a, b)
  const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l]
  const at = (s: number, o: number): P3 => [a.x + ux * s - uz * o, y, a.z + uz * s + ux * o]
  const n = Math.max(1, Math.round(l / 1.2))
  const joint = 0.03
  const flat = (s0: number, s1: number, o0: number, o1: number, up: number, colour: string) => {
    const [i, j, k, m] = [at(s0, o1), at(s1, o1), at(s1, o0), at(s0, o0)]
    for (const c of [i, j, k, m]) c[1] += up
    p.quad(i, j, k, m, colour)
  }
  flat(-w / 2, l + w / 2, -w / 2, w / 2, 0, '#7d7364')
  for (let i = 0; i < n; i++) flat((i * l) / n + joint, ((i + 1) * l) / n - joint, -w / 2 + joint, w / 2 - joint, 0.02, SLABS[(i * 5) % 3]!)
}

export function drawGarden(p: Paint, lights: Lights, lite: boolean) {
  for (const w of WALKS) drawWalk(p, w)
  for (const { a, b } of WAYS_IN) {
    const l = length(a, b)
    const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l]
    const [x, z] = [a.x - ux * 0.55, a.z - uz * 0.55]
    drawWalk(p, { a: { x: x - uz, z: z + ux }, b: { x: x + uz, z: z - ux }, w: 0.75, y: ON_PAVING })
  }
  const sides = lite ? 6 : 12
  p.tube([ROUND.x, 0.05, ROUND.z], [ROUND.x, 0.32, ROUND.z], ROUND.r + 0.1, ROUND.r + 0.05, lite ? 12 : 24, STONE, true)
  p.tube([ROUND.x, 0.3, ROUND.z], [ROUND.x, 0.35, ROUND.z], ROUND.r - 0.12, ROUND.r - 0.12, lite ? 12 : 24, '#4d3b2a', true)
  for (const q of POTS) {
    p.tube([q.x, 0, q.z], [q.x, 0.5, q.z], 0.2, 0.31, sides, CLAY, false, { low: 0.75 })
    p.tube([q.x, 0.46, q.z], [q.x, 0.55, q.z], 0.34, 0.34, sides, CLAY, true)
  }
  for (const { x, z } of GARDEN_LAMPS) {
    p.box(x, 0, z, 0.24, 0.16, 0.24, STONE)
    p.tube([x, 0.1, z], [x, 2.7, z], 0.05, 0.035, lite ? 4 : 7, IRON, false, { rough: 0.5 })
    p.box(x, 2.7, z, 0.26, 0.05, 0.26, IRON, 0, { under: true })
    p.box(x, 2.75, z, 0.2, 0.3, 0.2, '#f1e6cf', 0, { lamp: '#ffcf8c', rough: 0.4 })
    p.box(x, 3.05, z, 0.34, 0.06, 0.34, IRON, 0, { under: true })
    lights.halos.push({ at: [x, 2.9, z], size: 1.8 })
    lights.pools.push({ at: [x, 0.17, z], u: [3.4, 0, 0], v: [0, 0, -3.4], strength: 0.42 })
  }
  for (const b of BENCHES) {
    const [cos, sin] = [Math.cos(b.turn), Math.sin(b.turn)]
    const part = (s: number, y: number, o: number, w: number, h: number, d: number, colour: string) => p.box(b.x + s * cos - o * sin, y, b.z + s * sin + o * cos, w, h, d, colour, b.turn, { under: true })
    for (const s of [-0.7, 0.7]) {
      part(s, 0.05, 0, 0.07, 0.42, 0.46, IRON)
      part(s, 0.45, -0.24, 0.07, 0.48, 0.05, IRON)
    }
    for (const o of [-0.16, 0, 0.16]) part(0, 0.47, o, 1.7, 0.04, 0.13, WOOD)
    for (const y of [0.62, 0.79]) part(0, y, -0.2, 1.7, 0.12, 0.035, WOOD)
  }
}

export const GARDEN_PLANTS: Plant[] = [...FLOWERS, ...POTS.map((q, i): Plant => ({ ...q, y: 0.45, size: [0.34, 0.75, 0.34], tone: (i % 5) / 5, bloom: i % 2 ? 0.5 : 0.1, petals: PETALS[i % PETALS.length] }))]
