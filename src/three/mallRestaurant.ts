// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Point } from './plane'
import { MALL_TOP } from './site'
import type { Paint, P3 } from './streetKit'

const [WOOD, WOOD_2, FRAME, CREAM, STONE, ACCENT, CLAY] = ['#97795d', '#8a6d53', '#3d434a', '#efe6d3', '#bdb7aa', '#40357f', '#a9603f']
const GREEN = ['#4f7a3a', '#5d8a42', '#426a34']
const BLOOM = ['#c9538a', '#d9801f', '#d8b02c']
const FLOOR = MALL_TOP + 0.2

interface Area extends Point { w: number; d: number }
export const DECKS: Area[] = [
  { x: 67.3, z: 12.3, w: 29, d: 10.4 },
  { x: 84.3, z: 13.1, w: 5, d: 8.8 },
  { x: 89.4, z: 15.6, w: 5.2, d: 3.8 },
]
export const HOUSE = { x: 69.6, z: 3.1, w: 10.4, d: 6.2, h: 3.3 }
export const POND = { x: 58.6, z: 12.2, a: 4.1, b: 2.7 }
export const SHADES: Area[] = [67.1, 72.3].map((x) => ({ x, z: 10.6, w: 4.7, d: 5.4 }))
const grid = (xs: number[], zs: number[]): Point[] => xs.flatMap((x) => zs.map((z) => ({ x, z })))
export const SHADED = grid([65.9, 68.4, 71.1, 73.6], [9.3, 12])
export const OPEN = [...grid([77.6, 80.6, 83.6], [9.6, 12.6, 15.6]), ...grid([87.4, 90.4], [15.6]), ...grid([66, 69.4, 72.8], [15.6])]

export const shore = (grow = 0, n = 28): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2
    const r = 1 + 0.12 * Math.sin(2 * t + 0.6) + 0.05 * Math.sin(3 * t)
    return { x: POND.x + Math.cos(t) * (POND.a * r + grow), z: POND.z + Math.sin(t) * (POND.b * r + grow) }
  })

function table(p: Paint, { x, z }: Point, i: number, lite: boolean) {
  const sides = lite ? 6 : 12
  p.tube([x, FLOOR, z], [x, FLOOR + 0.72, z], 0.05, 0.05, 4, FRAME)
  p.tube([x, FLOOR + 0.72, z], [x, FLOOR + 0.77, z], 0.5, 0.5, sides, CREAM, true)
  p.box(x, FLOOR + 0.77, z, 0.1, 0.13, 0.1, '#f6e3bd', 0, { lamp: '#ffc27a' })
  for (let k = 0; k < 4; k++) {
    const t = (k * Math.PI) / 2 + (i % 2) * 0.4
    const at = (r: number): [number, number] => [x + Math.sin(t) * r, z + Math.cos(t) * r]
    const [sx, sz] = at(0.82)
    const [bx, bz] = at(1.02)
    p.box(sx, FLOOR + (lite ? 0 : 0.4), sz, 0.42, lite ? 0.45 : 0.06, 0.42, ACCENT, -t)
    p.box(bx, FLOOR + 0.44, bz, 0.42, 0.46, 0.05, ACCENT, -t)
    if (!lite) for (const [a, b] of [[-0.18, 0.66], [0.18, 0.66], [-0.18, 1], [0.18, 1]] as const) p.box(x + Math.sin(t) * b + Math.cos(t) * a, FLOOR, z + Math.cos(t) * b - Math.sin(t) * a, 0.04, 0.4, 0.04, FRAME, -t)
  }
}

function shrub(p: Paint, x: number, y: number, z: number, i: number, lite: boolean) {
  const [sides, r, h] = [lite ? 5 : 8, 0.3 + (i % 3) * 0.04, 0.55 + ((i * 5) % 4) * 0.08]
  p.tube([x, y, z], [x, y + h * 0.55, z], r * 0.75, r, sides, GREEN[i % 3]!, false, { low: 0.7 })
  p.tube([x, y + h * 0.55, z], [x, y + h, z], r, r * 0.35, sides, GREEN[i % 3]!, true)
  if (!lite && i % 2) p.box(x + 0.1, y + h * 0.8, z + 0.12, 0.2, 0.16, 0.2, BLOOM[i % 3]!, 0.6)
}

function planter(p: Paint, x0: number, z0: number, x1: number, z1: number, lite: boolean) {
  const long = Math.hypot(x1 - x0, z1 - z0)
  p.box((x0 + x1) / 2, MALL_TOP, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.6, 0.65, Math.abs(z1 - z0) + 0.6, CLAY, 0, { low: 0.75 })
  const n = Math.max(1, Math.round(long / 0.7))
  for (let i = 0; i <= n; i++) shrub(p, x0 + ((x1 - x0) * i) / n, MALL_TOP + 0.6, z0 + ((z1 - z0) * i) / n, i, lite)
}

function pond(p: Paint, lite: boolean) {
  const n = lite ? 16 : 32
  const [inner, outer] = [shore(0, n), shore(0.42, n)]
  const [low, top] = [FLOOR + 0.16, FLOOR + 0.34]
  const on = (q: Point, y: number): P3 => [q.x, y, q.z]
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [inner[i]!, inner[(i + 1) % n]!, outer[i]!, outer[(i + 1) % n]!]
    p.quad(on(b, top), on(a, top), on(c, top), on(d, top), STONE)
    p.quad(on(d, FLOOR), on(c, FLOOR), on(c, top), on(d, top), STONE, { low: 0.75 })
    p.quad(on(a, low), on(b, low), on(b, top), on(a, top), '#8d9a98', { low: 0.6 })
    p.quad([POND.x, low, POND.z], on(b, low), on(a, low), on(a, low), '#2f7f8f', { rough: 0.05, lamp: '#0d3a44' })
  }
  for (const [dx, dz, r] of [[-2.3, 0.5, 0.42], [-1.7, 1.1, 0.3], [1.9, -0.9, 0.4], [2.5, -0.3, 0.28], [0.6, 1.3, 0.34]] as const)
    p.tube([POND.x + dx, low, POND.z + dz], [POND.x + dx, low + 0.03, POND.z + dz], r, r, lite ? 6 : 10, GREEN[1]!, true)
  for (const [dx, dz] of [[-2.2, 0.55], [1.95, -0.85]] as const) p.tube([POND.x + dx, low, POND.z + dz], [POND.x + dx, low + 0.2, POND.z + dz], 0.05, 0.15, 6, '#e7b3c9', true)
}

function shade(p: Paint, s: Area, lite: boolean) {
  const [y, a, b] = [FLOOR + 2.7, s.w / 2, s.d / 2]
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) p.box(s.x + i * (a - 0.1), FLOOR, s.z + j * (b - 0.1), 0.12, 2.7, 0.12, WOOD_2)
  const tip: P3 = [s.x, y + 0.75, s.z]
  const edge: P3[] = [[s.x - a, y, s.z + b], [s.x + a, y, s.z + b], [s.x + a, y, s.z - b], [s.x - a, y, s.z - b]]
  edge.forEach((q, i) => {
    const r = edge[(i + 1) % 4]!
    p.quad(q, r, tip, tip, i % 2 ? '#e2d6bd' : CREAM, { lamp: '#4a3520' })
    p.quad(r, q, tip, tip, CREAM, { lamp: '#a87a48' })
    const down = (v: P3): P3 => [v[0], v[1] - 0.22, v[2]]
    p.quad(down(q), down(r), r, q, ACCENT)
    p.quad(down(r), down(q), q, r, ACCENT)
  })
  p.tube([s.x, y - 0.1, s.z], [s.x, y + 0.2, s.z], 0.2, 0.08, lite ? 6 : 10, '#fff0d2', true, { lamp: '#ffd9a0' })
}

function house(p: Paint) {
  const { x, z, w, d, h } = HOUSE
  p.box(x, MALL_TOP, z, w, h, d, CREAM, 0, { low: 0.85 })
  const [front, y0, y1] = [z + d / 2 + 0.03, FLOOR + 0.1, MALL_TOP + 2.7]
  const n = 7
  for (let i = 0; i < n; i++) {
    const [a, b] = [x - w / 2 + 0.3 + ((w - 0.6) * i) / n, x - w / 2 + 0.3 + ((w - 0.6) * (i + 1)) / n]
    p.quad([a, y0, front], [b, y0, front], [b, y1, front], [a, y1, front], i === 3 ? '#7f9ba6' : '#5a7a88', { lamp: '#e0a860', rough: 0.12 })
    p.box(b, y0, front, 0.07, y1 - y0, 0.06, FRAME)
  }
  p.box(x, y1 + 0.1, front + 0.03, w * 0.55, 0.36, 0.08, ACCENT, 0, { lamp: '#3a2f80' })
  p.box(x, MALL_TOP + h, z + 0.4, w + 0.8, 0.22, d + 1.6, WOOD, 0, { under: true })
  p.box(x + 3.6, MALL_TOP + h + 0.22, z - 1.6, 0.8, 0.9, 0.8, '#b9bcbd')
}

function deck(p: Paint, { x, z, w, d }: Area, lite: boolean) {
  p.box(x, MALL_TOP, z, w, 0.2, d, WOOD)
  if (lite) return
  const n = Math.round(d / 0.65)
  for (let i = 0; i < n; i += 2) {
    const z0 = z - d / 2 + (d * i) / n
    p.quad([x - w / 2, FLOOR + 0.01, z0 + d / n], [x + w / 2, FLOOR + 0.01, z0 + d / n], [x + w / 2, FLOOR + 0.01, z0], [x - w / 2, FLOOR + 0.01, z0], WOOD_2)
  }
}

function lampLine(p: Paint, posts: Point[], lite: boolean) {
  const y = FLOOR + 3
  posts.forEach((a, i) => {
    p.tube([a.x, FLOOR, a.z], [a.x, y, a.z], 0.05, 0.04, 5, FRAME)
    const b = posts[i + 1]
    if (!b) return
    const n = lite ? 5 : 9
    for (let k = 0; k < n; k++) {
      const [t, s] = [k / n, (k + 1) / n]
      const at = (v: number): P3 => [a.x + (b.x - a.x) * v, y - 1.6 * v * (1 - v), a.z + (b.z - a.z) * v]
      if (!lite) p.tube(at(t), at(s), 0.012, 0.012, 3, FRAME)
      const [lx, ly, lz] = at((t + s) / 2)
      p.box(lx, ly - 0.14, lz, 0.13, 0.15, 0.13, '#fff0d2', 0, { lamp: '#ffd9a0', under: true })
    }
  })
}

export function drawRestaurant(p: Paint, lite: boolean) {
  for (const d of DECKS) deck(p, d, lite)
  house(p)
  pond(p, lite)
  for (const s of SHADES) shade(p, s, lite)
  ;[...SHADED, ...OPEN].forEach((t, i) => table(p, t, i, lite))
  lampLine(p, [{ x: 76, z: 7.6 }, { x: 78.8, z: 7.6 }, { x: 81.6, z: 7.6 }], lite)
  lampLine(p, [{ x: 76, z: 14.1 }, { x: 80.6, z: 14.1 }, { x: 85.4, z: 14.1 }], lite)
  planter(p, 53.6, 7.6, 53.6, 16.8, lite)
  planter(p, 76.4, 6.4, 81.4, 6.4, lite)
  planter(p, 55, 16.9, 63.2, 16.9, lite)
  const [a, b, z] = [52.6, 92.2, 18.3]
  for (const [s, t] of [[a, b], [b, a]] as const) p.quad([s, MALL_TOP + 1, z], [t, MALL_TOP + 1, z], [t, MALL_TOP + 1.35, z], [s, MALL_TOP + 1.35, z], '#a9c3c9', { rough: 0.1 })
  p.tube([a, MALL_TOP + 1.37, z], [b, MALL_TOP + 1.37, z], 0.03, 0.03, 4, FRAME)
}

export const STANDS: Point[][] = [
  ...[...DECKS, HOUSE, ...SHADES].map(({ x, z, w, d }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: x + (i! * w) / 2, z: z + (j! * d) / 2 }))),
  shore(0.42),
  ...[...SHADED, ...OPEN].map((t) => Array.from({ length: 8 }, (_, k) => ({ x: t.x + Math.cos(k * 0.785) * 1.05, z: t.z + Math.sin(k * 0.785) * 1.05 }))),
]
