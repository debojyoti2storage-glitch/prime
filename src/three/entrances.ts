// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { insidePolygon, type Point } from './plane'
import { BLOCKS, DRIVES, PARKING } from './site'
import type { Lights } from './streetFurniture'
import type { P3, Paint } from './streetKit'

export interface Entrance extends Point {
  block: number
  turn: number
  side: 1 | -1
  w: number
  out: number
}

const from = (e: Omit<Entrance, 'out' | 'block' | 'w'>, u: number, v: number): Point => {
  const [cos, sin] = [Math.cos(e.turn) * e.side, Math.sin(e.turn) * e.side]
  return { x: e.x + u * cos - v * sin, z: e.z + u * sin + v * cos }
}

export const ENTRANCES: Entrance[] = (
  [
    [2, -7.85, -6.02, -1, 1.9],
    [2, 7.8, -6.02, -1, 1.9],
    [3, -9.4, 3.95, 1, 3.4],
    [3, 9.4, 3.95, 1, 3.4],
    [4, 0.7, 4.55, 1, 3.4],
  ] as const
).map(([block, x, z, side, w]) => {
  const { centre, turn } = BLOCKS[block - 1]!
  const door = { ...from({ ...centre, turn, side: 1 }, x, z), turn, side }
  let out = 0
  while (out < 20 && ![...DRIVES, ...PARKING].some((d) => insidePolygon(from(door, 0, out), d)) && !(block === 2 && from(door, 0, out).z < 0.45)) out += 0.05
  return { ...door, block, w, out: out - 0.1 }
})

export const ENTRY_W = 1.6
export const ENTRY_WALKS = ENTRANCES.map((e) => ({ a: from(e, 0, ENTRY_W / 2), b: from(e, 0, e.out - ENTRY_W / 2), w: ENTRY_W }))
export const atEntry = (p: Point) => ENTRANCES.some((e) => { const q = from(e, 0, e.out); return Math.hypot(q.x - p.x, q.z - p.z) < ENTRY_W / 2 + 0.25 })

const [PALE, BRONZE, GLASS, STEP] = ['#e6e0d2', '#4a3b2c', '#33454f', '#c2b9a6']

export function drawEntrances(p: Paint, lights: Lights, lite: boolean) {
  for (const e of ENTRANCES) {
    const angle = e.turn + (e.side < 0 ? Math.PI : 0)
    const box = (u: number, y: number, v: number, w: number, h: number, d: number, colour: string, coat = {}) => {
      const c = from(e, u, v)
      p.box(c.x, y, c.z, w, h, d, colour, angle, coat)
    }
    const h = 2.75
    const half = e.w / 2
    if (e.block !== 2) box(0, 0, -1.4, e.w, h, 2.8, PALE)
    for (const s of [-1, 1]) box(s * (half - 0.12), 0, 0.14, 0.24, h, 0.28, PALE)
    box(0, 2.42, 0.14, e.w, h - 2.42, 0.28, PALE, { under: true })
    const inner = half - 0.24
    box(0, 0.1, 0.04, inner * 2, 2.32, 0.08, GLASS, { rough: 0.2, lamp: '#ffd9a0' })
    for (const u of lite ? [0] : [-inner + 0.03, -0.45, 0, 0.45, inner - 0.03]) if (Math.abs(u) < inner) box(u, 0.1, 0.1, 0.05, 2.32, 0.06, BRONZE)
    if (!lite) for (const u of [-0.1, 0.1]) box(u, 0.85, 0.15, 0.03, 0.6, 0.04, '#d8c49a', { rough: 0.3 })
    box(0, 0, 0.7, e.w - 0.1, 0.1, 1.2, STEP)
    box(0, h, 0.85, e.w + 0.3, 0.16, 2.1, PALE, { under: true })
    box(0, h + 0.03, 1.91, e.w + 0.32, 0.1, 0.03, BRONZE)
    for (const s of [-1, 1]) box(s * (half - 0.05), 0, 1.75, 0.13, h, 0.13, BRONZE)
    box(0, h - 0.06, 0.9, 0.5, 0.06, 0.5, '#f6eeda', { lamp: '#ffd9a0', under: true })
    const sill = ([[-1.4, e.out + 0.35], [1.4, e.out + 0.35], [1.4, e.out - 0.45], [-1.4, e.out - 0.45]] as const).map(([u, v]): P3 => {
      const q = from(e, u, v)
      return [q.x, 0.085, q.z]
    })
    p.quad(sill[0]!, sill[1]!, sill[2]!, sill[3]!, '#b0a58f')
    const spot = from(e, 0, 1.3)
    const at: P3 = [spot.x, h - 0.2, spot.z]
    lights.halos.push({ at, size: 1.5 })
    lights.pools.push({ at: [spot.x, 0.17, spot.z], u: [2.6, 0, 0], v: [0, 0, -2.6], strength: 0.55 })
  }
}
