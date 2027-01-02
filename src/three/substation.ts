// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import type { Point } from './plane'
import { SUBSTATION } from './site'
import type { Lights } from './streetFurniture'
import { Face, type P3, type Paint } from './streetKit'

const { cx, cz, w, d } = SUBSTATION
const [X0, X1, Z0, Z1] = [cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2]
const [STEEL, TANK, FIN, BROWN, CONCRETE, WALL, TRIM, GREEN] = ['#8b9195', '#7f8c8d', '#6d797b', '#7a4b3a', '#a8a49b', '#d3cabb', '#40357f', '#4a6d56']
const FENCE = 2.3
const GATE = { z: cz + 2.5, w: 4 }
const HOUSE = { x: X0 + 4.6, z: Z0 + 3.4, w: 7, d: 4.4, h: 3.5 }
export const DANGER = { x: HOUSE.x - 1.3, y: 2.35, z: HOUSE.z + HOUSE.d / 2 + 0.05, w: 3.6, h: 1.05 }
const FRAMES = [Z1 - 2, Z1 - 8.4]
const SPAN = 9
const TOP = 7.2
const FRAME_X = X1 - 6.8
const PHASES = [-2.8, 0, 2.8]
const TRANSFORMERS: Point[] = [{ x: FRAME_X - 2.6, z: Z1 - 11.8 }, { x: FRAME_X + 2.6, z: Z1 - 11.8 }]

function insulator(p: Paint, x: number, y: number, z: number, long: number, lite: boolean) {
  p.tube([x, y, z], [x, y + long, z], 0.05, 0.05, 5, BROWN)
  for (let i = 0; i < (lite ? 2 : 4); i++) {
    const at = y + (long * (i + 0.5)) / (lite ? 2 : 4)
    p.tube([x, at - 0.05, z], [x, at + 0.05, z], 0.13, 0.08, lite ? 5 : 8, BROWN, true, { rough: 0.3 })
  }
}

function drawFence(p: Paint, lite: boolean) {
  const run = (a: Point, b: Point) => {
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    const turn = Math.atan2(b.z - a.z, b.x - a.x)
    const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
    const mid = at(0.5)
    p.box(mid.x, 0, mid.z, long, 0.3, 0.2, CONCRETE, turn)
    for (const y of [0.45, 1.3, FENCE - 0.12]) p.box(mid.x, y, mid.z, long, 0.05, 0.05, GREEN, turn, { under: true })
    const posts = Math.max(1, Math.round(long / 2.6))
    for (let i = 0; i <= posts; i++) p.box(at(i / posts).x, 0, at(i / posts).z, 0.1, FENCE + 0.1, 0.1, GREEN, turn)
    const bars = Math.round(long / (lite ? 0.7 : 0.26))
    for (let i = 1; i < bars; i++) p.box(at(i / bars).x, 0.3, at(i / bars).z, 0.025, FENCE - 0.3, 0.025, GREEN, turn)
  }
  run({ x: X0, z: Z1 }, { x: X1, z: Z1 })
  run({ x: X0, z: Z0 }, { x: X1, z: Z0 })
  run({ x: X0, z: Z0 }, { x: X0, z: Z1 })
  run({ x: X1, z: Z0 }, { x: X1, z: GATE.z - GATE.w / 2 })
  run({ x: X1, z: GATE.z + GATE.w / 2 }, { x: X1, z: Z1 })
  for (const side of [-1, 1]) run({ x: X1, z: GATE.z + side * 0.06 }, { x: X1, z: GATE.z + side * (GATE.w / 2 - 0.08) })
}

function drawHouse(p: Paint, lights: Lights) {
  const { x, z, w: hw, d: hd, h } = HOUSE
  p.box(x, 0, z, hw + 0.3, 0.3, hd + 0.3, CONCRETE)
  p.box(x, 0.3, z, hw, h - 0.3, hd, WALL, 0, { low: 0.88 })
  p.box(x, h, z, hw + 0.7, 0.22, hd + 0.7, '#ece7dc', 0, { under: true })
  p.box(x, h + 0.22, z, hw + 0.3, 0.12, hd + 0.3, '#a9a69e')
  const front = new Face(p, x - hw / 2, z + hd / 2, { x: 1, z: 0 })
  front.front(0, hw, h - 0.45, h - 0.2, 0.02, TRIM)
  front.block(hw - 2.1, hw - 0.7, 0.3, 2.5, 0, 0.05, '#5d6670')
  front.front(hw - 1.42, hw - 1.38, 0.3, 2.5, 0.06, '#3d434a')
  const side = new Face(p, x + hw / 2, z + hd / 2, { x: 0, z: -1 })
  for (const s of [0.6, 2.5]) {
    side.front(s, s + 1.3, 1.5, 2.6, 0.02, '#4a5056')
    for (let k = 0; k < 5; k++) side.block(s, s + 1.3, 1.55 + k * 0.21, 1.62 + k * 0.21, 0.02, 0.08, STEEL)
  }
  const lamp: P3 = [x + 1.05, 2.95, z + hd / 2 + 0.15]
  p.box(lamp[0], lamp[1] - 0.1, lamp[2], 0.3, 0.16, 0.2, '#f1e6cf', 0, { lamp: '#ffe0ae', under: true, rough: 0.4 })
  lights.halos.push({ at: lamp, size: 2.2 })
  lights.pools.push({ at: [lamp[0], 0.12, lamp[2] + 1.8], u: [3.6, 0, 0], v: [0, 0, -2.4], strength: 0.6 })
}

function drawTransformer(p: Paint, { x, z }: Point, lite: boolean) {
  p.box(x, 0, z, 3.5, 0.4, 2.8, CONCRETE, 0, { low: 0.8 })
  p.box(x, 0.4, z, 2, 1.8, 1.3, TANK, 0, { low: 0.8, rough: 0.5 })
  p.box(x, 2.2, z, 2.16, 0.1, 1.46, FIN)
  const fins = lite ? 5 : 11
  for (const s of [-1, 1]) for (let i = 0; i < fins; i++) p.box(x + ((i + 0.5) / fins - 0.5) * 1.8, 0.6, z + s * 0.9, 0.06, 1.4, 0.5, FIN, 0, { low: 0.75, rough: 0.5 })
  p.tube([x - 1.2, 2.95, z - 0.5], [x + 0.5, 2.95, z - 0.5], 0.27, 0.27, lite ? 7 : 14, TANK, true, { rough: 0.5 })
  for (const s of [-0.9, 0.2]) p.box(x + s, 2.3, z - 0.5, 0.08, 0.45, 0.3, STEEL)
  for (const s of [-0.6, 0, 0.6]) insulator(p, x + s, 2.3, z + 0.35, 0.75, lite)
}

export function drawSubstation(p: Paint, lights: Lights, lite: boolean) {
  p.quad([X0, 0.06, Z1], [X1, 0.06, Z1], [X1, 0.06, Z0], [X0, 0.06, Z0], '#8d8c88')
  p.quad([X1 - 6, 0.075, GATE.z + 1.8], [X1 + 2.2, 0.075, GATE.z + 1.8], [X1 + 2.2, 0.075, GATE.z - 1.8], [X1 - 6, 0.075, GATE.z - 1.8], '#a19d94')
  drawFence(p, lite)
  drawHouse(p, lights)
  for (const t of TRANSFORMERS) drawTransformer(p, t, lite)
  for (const z of FRAMES) {
    for (const s of [-SPAN / 2, SPAN / 2]) {
      p.box(FRAME_X + s, 0, z, 0.7, 0.3, 0.7, CONCRETE)
      p.box(FRAME_X + s, 0.3, z, 0.24, TOP + 0.5, 0.24, STEEL, 0, { rough: 0.5 })
    }
    p.box(FRAME_X, TOP - 0.3, z, SPAN + 0.6, 0.26, 0.26, STEEL, 0, { under: true, rough: 0.5 })
    for (const s of PHASES) insulator(p, FRAME_X + s, TOP, z, 0.6, lite)
  }
  for (const s of PHASES) {
    p.box(FRAME_X + s, 0, Z1 - 5.2, 0.5, 1.1, 0.5, CONCRETE)
    p.box(FRAME_X + s, 1.1, Z1 - 5.2, 0.34, 0.5, 0.8, TANK)
    for (const k of [-0.3, 0.3]) insulator(p, FRAME_X + s, 1.6, Z1 - 5.2 + k, 1, lite)
  }
  const mast = { x: X0 + 1.4, z: Z1 - 1.6 }
  p.tube([mast.x, 0, mast.z], [mast.x, 7.4, mast.z], 0.09, 0.05, lite ? 5 : 8, STEEL)
  p.box(mast.x + 0.3, 7.2, mast.z - 0.3, 0.6, 0.2, 0.6, '#f4efe2', 0, { lamp: '#ffe0ae', under: true, rough: 0.4 })
  lights.halos.push({ at: [mast.x + 0.3, 7.2, mast.z - 0.3], size: 3 })
  lights.pools.push({ at: [cx, 0.11, cz + 2], u: [7.6, 0, 0], v: [0, 0, -6.2], strength: 0.5 })
}

export function substationWires(pole: P3): [P3, P3][] {
  const tip = (s: number, z: number): P3 => [FRAME_X + s, TOP + 0.6, z]
  return PHASES.flatMap((s, i): [P3, P3][] => [
    [[pole[0], pole[1], pole[2] + (i - 1) * 0.78], tip(s, FRAMES[0]!)],
    [tip(s, FRAMES[0]!), tip(s, FRAMES[1]!)],
    ...TRANSFORMERS.map((t): [P3, P3] => [tip(s, FRAMES[1]!), [t.x + (i - 1) * 0.6, 3.05, t.z + 0.35]]),
  ])
}

export function dangerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [512, 150]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#f2c21c'
  g.fillRect(0, 0, 512, 150)
  g.fillStyle = '#1d1d1d'
  g.textAlign = 'center'
  g.font = '700 50px system-ui, sans-serif'
  g.fillText('Electric substation', 256, 64, 480)
  g.fillStyle = '#b3201a'
  g.font = '700 44px system-ui, sans-serif'
  g.fillText('Danger · High voltage', 256, 122, 480)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
