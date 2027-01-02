// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { writeFileSync } from 'node:fs'
import { insidePolygon, type Point } from '../src/three/plane'
import { APRONS, DRIVES, PARKING } from '../src/three/site'

const STEP = 0.4
const [X0, Z0, NX, NZ] = [-106, -106, 325, 340]
const [GREEN, ROAD] = [2, 1.2]
type Line = [Point, Point]
type Field = Float64Array
const at = (i: number, j: number): Point => ({ x: X0 + i * STEP, z: Z0 + j * STEP })

const toLine = (p: Point, [a, b]: Line) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz)
}
const field = (f: (p: Point, k: number) => number): Field => Float64Array.from({ length: NX * NZ }, (_, k) => f(at(k % NX, Math.floor(k / NX)), k))

function zero(f: Field, level: number): Line[] {
  const out: Line[] = []
  for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const
      const v = c.map(([a, b]) => f[b * NX + a]! - level)
      const [into, from]: [Point[], Point[]] = [[], []]
      for (let k = 0; k < 4; k++) {
        const [a, b] = [v[k]!, v[(k + 1) % 4]!]
        if (a < 0 === b < 0) continue
        const [p, q, t] = [at(...c[k]!), at(...c[(k + 1) % 4]!), a / (a - b)]
        ;(a < 0 ? from : into).push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t })
      }
      into.forEach((p, k) => out.push([p, from[k]!]))
    }
  return out
}
const distance = (lines: Line[], sign: (k: number) => boolean) => field((p, k) => (sign(k) ? -1 : 1) * lines.reduce((m, l) => (Math.abs(l[0].x - p.x) - m > 1 || Math.abs(l[0].z - p.z) - m > 1 ? m : Math.min(m, toLine(p, l))), 9))

const shapes = [...DRIVES, ...APRONS, ...PARKING]
const raw = field((p) => (shapes.some((s) => insidePolygon(p, s)) ? -1 : Math.min(9, ...shapes.flatMap((s) => s.map((a, i) => toLine(p, [a, s[(i + 1) % s.length]!]))))))
const wide = distance(zero(raw, GREEN), (k) => raw[k]! < GREEN)
const narrow = distance(zero(wide, -GREEN - ROAD), (k) => wide[k]! < -GREEN - ROAD)

function simpler(p: Point[], most: number): Point[] {
  const [a, b] = [p[0]!, p[p.length - 1]!]
  let [far, where] = [0, 0]
  p.forEach((q, i) => {
    const d = toLine(q, [a, b])
    if (d > far) [far, where] = [d, i]
  })
  return far < most ? [a, b] : [...simpler(p.slice(0, where + 1), most).slice(0, -1), ...simpler(p.slice(where), most)]
}
const name = (p: Point) => `${p.x.toFixed(4)}/${p.z.toFixed(4)}`
const next = new Map(zero(narrow, ROAD).map(([a, b]) => [name(a), [a, b]] as const))
const loops: [number, number][][] = []
while (next.size) {
  const [first] = next.values()
  const loop: Point[] = []
  for (let l = first as Line | undefined; l; l = next.get(name(l[1])) as Line | undefined) {
    next.delete(name(l[0]))
    loop.push(l[0])
  }
  if (loop.length < 20) continue
  const half = Math.floor(loop.length / 2)
  const short = [...simpler(loop.slice(0, half + 1), 0.05).slice(0, -1), ...simpler([...loop.slice(half), loop[0]!], 0.05).slice(0, -1)]
  loops.push(short.map((p) => [+p.x.toFixed(2), +p.z.toFixed(2)]))
}
const size = (l: [number, number][]) => Math.abs(l.reduce((s, [x, z], i) => s + x * l[(i + 1) % l.length]![1] - l[(i + 1) % l.length]![0] * z, 0) / 2)
loops.sort((a, b) => size(b) - size(a))
writeFileSync('src/three/road-edges.json', JSON.stringify(loops))
console.log(loops.map((l) => `${l.length} points, ${size(l).toFixed(0)} m2`).join('\n'))
