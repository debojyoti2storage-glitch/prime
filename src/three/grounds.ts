// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { CarPlace } from './carShape'
import { insidePolygon, type Point } from './plane'
import { atEntry } from './entrances'
import { atGardenWay } from './garden'
import PLANTED from './planted.json'
import EDGES from './road-edges.json'
import { BAY_BEDS, BAY_SIZE, GANGWAYS, ISLE, OPEN_BAYS, WALL_Z } from './site'
import type { Lights } from './streetFurniture'
import type { P3, Paint } from './streetKit'
import type { Plant } from './trees'

export const ROAD_EDGES: Point[][] = (EDGES as [number, number][][]).map((l) => l.map(([x, z]) => ({ x, z })))
export const onRoad = (p: Point) => insidePolygon(p, ROAD_EDGES[0]!) && !ROAD_EDGES.slice(1).some((l) => insidePolygon(p, l))

const rect = (x0: number, z0: number, x1: number, z1: number): Point[] => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]
export const HARD: Point[][] = [rect(-13.4, -29.4, 18, 25), rect(-78.6, 18.4, -23.2, 25)]

const at = (p: number[]) => ({ x: p[0]!, z: p[1]! })
export const BEDS: Plant[] = (PLANTED.beds as [number, number, number, number, number, number, string | 0][]).map(([x, z, w, h, d, tone, petals]) => ({ x, z, size: [w, h, d], tone, bloom: petals ? 0.42 : 0, petals: petals || '#ffffff' }))
export const GARDEN_TREES: (Point & { s: number; kind: number })[] = PLANTED.trees.map((t) => ({ ...at(t), s: t[2]!, kind: t[3]! }))
export const GARDEN_PALMS: (Point & { h: number })[] = PLANTED.palms.map((t) => ({ ...at(t), h: t[2]! }))
export const LAMPS: Point[] = PLANTED.lamps.map(at)

const pick = <T,>(list: readonly T[], i: number) => list[((i % list.length) + list.length) % list.length]!
const COLOURS = ['#e6e6e2', '#232528', '#aeb2b5', '#5d6266', '#e6e6e2', '#7a2424', '#2c4260']
export const BAY_CARS: CarPlace[] = OPEN_BAYS.filter((_, i) => i % 7 !== 3 && i % 5 !== 2).map((b, i) => ({ x: b.x, y: 0.05, z: b.z, turn: b.turn + (i % 3 ? 0 : Math.PI) + Math.sin(i * 3.1) * 0.02, colour: pick(COLOURS, i * 3), kind: pick([0, 2, 1, 0, 1] as const, i) }))

const [BLACK, WHITE, SOIL, IRON] = ['#33332f', '#eceae2', '#4d3b2a', '#2f3437']
const TOP = 0.17

function ring(p: Paint, c: Point, r: number, lite: boolean) {
  const n = lite ? 12 : 22
  const at = (i: number, k: number, y: number): P3 => [c.x + Math.cos((-i / n) * Math.PI * 2) * k, y, c.z + Math.sin((-i / n) * Math.PI * 2) * k]
  for (let i = 0; i < n; i++) {
    const colour = i % 2 ? BLACK : WHITE
    p.quad(at(i, r, 0), at(i + 1, r, 0), at(i + 1, r, TOP), at(i, r, TOP), colour, { low: 0.8 })
    p.quad(at(i, r, TOP), at(i + 1, r, TOP), at(i + 1, r - 0.2, TOP), at(i, r - 0.2, TOP), colour)
    p.quad(at(i, r - 0.2, 0.14), at(i + 1, r - 0.2, 0.14), [c.x, 0.2, c.z], [c.x, 0.2, c.z], SOIL)
  }
}

export function drawGrounds(p: Paint, lights: Lights, lite: boolean) {
  const stone = lite ? 2 : 1
  for (const loop of ROAD_EDGES) {
    let count = 0
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length]!
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l]
      const side = onRoad({ x: (a.x + b.x) / 2 - uz * 0.05, z: (a.z + b.z) / 2 + ux * 0.05 }) ? -1 : 1
      const n = Math.max(1, Math.round(l / stone))
      for (let k = 0; k < n; k++, count++) {
        const mid = { x: a.x + (ux * l * (k + 0.5)) / n, z: a.z + (uz * l * (k + 0.5)) / n }
        if (mid.z > WALL_Z - 0.2 || atEntry(mid) || atGardenWay(mid) || (Math.abs(mid.x) < 13.9 && mid.z > -29.9 && mid.z < 20.2)) continue
        const at = (s: number, out: number, y: number): P3 => [a.x + ux * s - uz * out * side, y, a.z + uz * s + ux * out * side]
        const [s0, s1] = side > 0 ? [((k + 1) * l) / n, (k * l) / n] : [(k * l) / n, ((k + 1) * l) / n]
        const colour = count % 2 ? BLACK : WHITE
        p.quad(at(s0, 0, 0), at(s1, 0, 0), at(s1, 0, TOP), at(s0, 0, TOP), colour, { low: 0.8 })
        p.quad(at(s0, 0, TOP), at(s1, 0, TOP), at(s1, 0.2, TOP), at(s0, 0.2, TOP), colour)
      }
    })
  }
  ring(p, ISLE, ISLE.r, lite)
  for (const b of BAY_BEDS) {
    p.box(b.x, 0, b.z, BAY_SIZE.w - 0.3, TOP, BAY_SIZE.l, WHITE, 0, { low: 0.8 })
    p.box(b.x, TOP - 0.01, b.z, BAY_SIZE.w - 0.65, 0.03, BAY_SIZE.l - 0.35, SOIL)
  }
  const flat = (c: Point, turn: number, shape: [number, number][], colour = WHITE) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const [a, b, d, e] = shape.map(([u, v]): P3 => [c.x + u * cos - v * sin, 0.075, c.z + u * sin + v * cos])
    p.quad(a!, b!, d!, e!, colour)
  }
  const half = BAY_SIZE.w / 2
  for (const b of OPEN_BAYS) for (const e of [-half, half]) flat(b, b.turn, [[-BAY_SIZE.l / 2, e + 0.05], [BAY_SIZE.l / 2, e + 0.05], [BAY_SIZE.l / 2, e - 0.05], [-BAY_SIZE.l / 2, e - 0.05]])
  for (const g of GANGWAYS) for (let i = 0; i < 5; i++) flat({ x: g.x, z: g.z - 1.9 + i * 0.95 }, 0, [[-0.85, 0.22], [0.85, 0.22], [0.85, -0.22], [-0.85, -0.22]])
  for (let i = 0; i < 9; i++) flat({ x: -89.5 + i * 0.98, z: 1 }, 0, [[-0.27, 1.2], [0.27, 1.2], [0.27, -1.2], [-0.27, -1.2]])
  for (const [x, z, turn] of [[-87.9, 13, -Math.PI / 2], [-83.3, 9, Math.PI / 2], [-19.9, 9, -Math.PI / 2], [-15.4, 4, Math.PI / 2], [-60, -7, 0], [-62, -18.3, -0.61], [-50, -72, -0.5]] as const) {
    if (!onRoad({ x, z })) continue
    flat({ x, z }, turn, [[-1.3, 0.1], [0.35, 0.1], [0.35, -0.1], [-1.3, -0.1]])
    flat({ x, z }, turn, [[0.3, 0.42], [1.3, 0], [1.3, 0], [0.3, -0.42]])
  }
  for (const { x, z } of LAMPS) {
    p.box(x, 0, z, 0.13, 0.62, 0.13, IRON)
    p.box(x, 0.62, z, 0.16, 0.13, 0.16, '#f6e7c8', 0, { lamp: '#ffc36f', rough: 0.4 })
    lights.halos.push({ at: [x, 0.7, z], size: 0.9 })
    lights.pools.push({ at: [x, 0.085, z], u: [2.3, 0, 0], v: [0, 0, -2.3], strength: 0.5 })
  }
}
