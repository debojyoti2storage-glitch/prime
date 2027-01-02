// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { CarPlace } from './carShape'
import { CAR_SHEDS } from './site'
import type { Lights } from './streetFurniture'
import { Face, type Paint } from './streetKit'

const TIN = ['#93b0a3', '#8aa99b', '#9bb6aa']
const [STEEL, RUST, LINE] = ['#77807f', '#8d7a66', '#d8d5ca']
const [BACK, FRONT] = [2.5, 3.05]
const BAY = 2.6

const runs = CAR_SHEDS.map((s) => {
  const u = { x: Math.cos(s.turn), z: Math.sin(s.turn) }
  const bays = Math.floor(s.w / BAY)
  return { s, u, bays, step: s.w / bays, x: s.cx - (u.x * s.w) / 2 + (u.z * s.d) / 2, z: s.cz - (u.z * s.w) / 2 - (u.x * s.d) / 2 }
})

export function drawCarShed(p: Paint, lights: Lights, lite: boolean) {
  for (const { s, u, bays, step, x, z } of runs) {
    const f = new Face(p, x, z, u)
    const height = (out: number) => BACK + ((FRONT - BACK) * out) / s.d
    const [o0, o1] = [-0.15, s.d + 0.35]
    const pitch = lite ? step / 2 : 0.3
    const n = Math.round(s.w / pitch)
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i * s.w) / n, ((i + 1) * s.w) / n]
      const colour = TIN[Math.floor(a / 1.3) % 3]!
      const m = lite ? b : (a + b) / 2
      const up = lite ? 0 : 0.05
      p.quad(f.at(a, height(o1), o1), f.at(m, height(o1) + up, o1), f.at(m, height(o0) + up, o0), f.at(a, height(o0), o0), colour, { rough: 0.5 })
      if (!lite) p.quad(f.at(m, height(o1) + up, o1), f.at(b, height(o1), o1), f.at(b, height(o0), o0), f.at(m, height(o0) + up, o0), colour, { rough: 0.5 })
    }
    p.quad(f.at(0, height(o0) - 0.01, o0), f.at(s.w, height(o0) - 0.01, o0), f.at(s.w, height(o1) - 0.01, o1), f.at(0, height(o1) - 0.01, o1), TIN[1]!, { low: 0.55, high: 0.55 })
    for (const out of lite ? [s.d] : [0.1, s.d / 2, s.d]) f.block(0, s.w, height(out) - 0.12, height(out) - 0.02, out - 0.04, out + 0.04, RUST)
    for (let i = 0; i <= bays; i++) {
      const at = i * step
      f.level(at - 0.05, at + 0.05, 0.02, 0.2, s.d, LINE)
      if (i % 2 && i < bays) continue
      for (const out of [0.1, s.d]) p.tube(f.at(at, 0, out), f.at(at, height(out) - 0.1, out), 0.055, 0.055, lite ? 4 : 8, STEEL)
      if (!lite) p.tube(f.at(at, height(0.1) - 0.15, 0.1), f.at(at, height(s.d) - 0.15, s.d), 0.035, 0.035, 5, STEEL)
      if (i % 6 === 2) {
        f.block(at - 0.45, at + 0.45, height(s.d / 2) - 0.2, height(s.d / 2) - 0.13, s.d / 2 - 0.05, s.d / 2 + 0.05, '#f1efe6')
        lights.halos.push({ at: f.at(at, 2.55, s.d / 2), size: 1.4 })
        const pool = f.at(at, 0.09, s.d)
        lights.pools.push({ at: pool, u: [u.x * 5, 0, u.z * 5], v: [u.z * 3.6, 0, -u.x * 3.6], strength: 0.4 })
      }
    }
  }
}

const COLOURS = ['#e6e6e2', '#aeb2b5', '#5d6266', '#e6e6e2', '#2c4260', '#232528', '#7a2424', '#c9c5b8']
export const SHED_CARS: CarPlace[] = runs.flatMap(({ s, u, bays, step, x, z }, r) =>
  Array.from({ length: bays }, (_, i) => i)
    .filter((i) => (i * 7 + r * 3) % 10 < 6)
    .map((i): CarPlace => {
      const [a, out] = [(i + 0.5) * step, s.d / 2 + 0.1 * (i % 3)]
      return { x: x + u.x * a - u.z * out, y: 0.02, z: z + u.z * a + u.x * out, turn: s.turn + (i % 4 ? -Math.PI / 2 : Math.PI / 2), colour: COLOURS[(i * 5 + r) % COLOURS.length]!, kind: ((i * 2 + r) % 3) as 0 | 1 | 2 }
    }),
)
