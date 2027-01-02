// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import type { Point } from './plane'
import { GATE, OPENINGS, ROAD, WALL_Z } from './site'
import type { Lights } from './streetFurniture'
import { FOOTPATH_HEIGHT, KERB_Z } from './streetLayout'
import type { P3, Paint } from './streetKit'

const [WALL, FRAME, GLASS, ROOF, STEEL, YELLOW, BLACK, WHITE, RED, KERB] = ['#ddd5c6', '#2c3033', '#3a4a52', '#3b3366', '#8b9195', '#d9a51c', '#1f2123', '#e9e7e0', '#b3271f', '#bdb9b0']

export const ISLAND = { x: GATE.x, z: WALL_Z - 0.55, w: 2.3, d: 3.7 }
const CABIN = { x: GATE.x, z: WALL_Z - 0.95, w: 1.9, d: 2.3 }
export const BARRIERS: (Point & { reach: number; open: boolean })[] = [
  { x: GATE.x - 0.85, z: WALL_Z + 0.9, reach: -4.1, open: true },
  { x: GATE.x + 0.85, z: WALL_Z + 0.9, reach: 4.1, open: false },
  ...OPENINGS.map((o, i) => ({ x: o.x - o.w / 2 + 0.35, z: WALL_Z - 0.7, reach: o.w - 0.9, open: i === 0 })),
]
export const CROSSING = { x: -9.4, w: 3 }
export const BREAKERS = [-31, 8]

interface Sign { text: string; back: string; ink: string; x: number; y: number; z: number; w: number; h: number;  face?: 'x' }
export const SIGNS: Sign[] = [
  { text: 'Security', back: ROOF, ink: '#ffffff', x: CABIN.x, y: 2.52, z: CABIN.z + CABIN.d / 2 + 0.24, w: 1.7, h: 0.3 },
  { text: 'In', back: '#1d6b3c', ink: '#ffffff', x: GATE.x - GATE.width / 2 - 1, y: 1.75, z: WALL_Z + 0.88, w: 0.95, h: 0.34 },
  { text: 'Out', back: '#a3271f', ink: '#ffffff', x: GATE.x + GATE.width / 2 + 1, y: 1.75, z: WALL_Z + 0.88, w: 0.95, h: 0.34 },
  { text: 'New Chord Road', back: '#1c5a3c', ink: '#ffffff', x: -40, y: 2.35, z: KERB_Z - 0.4, w: 2.2, h: 0.42 },
  { text: 'Go slow', back: YELLOW, ink: '#151515', x: BREAKERS[0]! - 5, y: 2.1, z: KERB_Z - 0.5, w: 1.1, h: 0.4, face: 'x' },
]

function barrier(p: Paint, b: (typeof BARRIERS)[number], lite: boolean) {
  const foot = Math.abs(b.x - GATE.x) < 2 ? 0.17 : 0.05
  p.box(b.x, foot, b.z, 0.32, 0.98, 0.34, YELLOW, 0, { rough: 0.45 })
  p.box(b.x, foot + 0.98, b.z, 0.36, 0.06, 0.38, FRAME)
  const lean = b.open ? 1.28 : 0
  const at = (l: number, up: number): P3 => [b.x + Math.sign(b.reach) * (Math.cos(lean) * l - Math.sin(lean) * up), foot + 0.82 + Math.sin(lean) * l + Math.cos(lean) * up, b.z + 0.22]
  const n = lite ? 5 : 10
  const long = Math.abs(b.reach)
  for (let i = 0; i < n; i++) p.tube(at((i * long) / n, 0), at(((i + 1) * long) / n, 0), 0.05, 0.05, lite ? 4 : 6, i % 2 ? RED : WHITE, i === n - 1, { rough: 0.5 })
  if (!b.open) p.tube(at(long - 0.1, 0), [at(long - 0.1, 0)[0], 0.05, b.z + 0.22], 0.03, 0.03, 4, STEEL)
}

function cabin(p: Paint, lights: Lights, lite: boolean) {
  const { x, z, w, d } = CABIN
  const [floor, sill, head] = [0.17, 1.02, 2.2]
  p.box(ISLAND.x, 0, ISLAND.z, ISLAND.w, 0.17, ISLAND.d, KERB, 0, { low: 0.75 })
  for (let i = 0; i < 6; i++) p.box(ISLAND.x - ISLAND.w / 2 + (ISLAND.w * (i + 0.5)) / 6, 0, ISLAND.z + ISLAND.d / 2 + 0.03, ISLAND.w / 6, 0.18, 0.08, i % 2 ? BLACK : YELLOW)
  p.box(x, floor, z, w, sill - floor, d, WALL, 0, { low: 0.82 })
  p.box(x, sill, z, w + 0.1, 0.06, d + 0.1, '#b9b1a2', 0, { under: true })
  p.box(x, sill + 0.06, z, w - 0.1, head - sill - 0.06, d - 0.1, GLASS, 0, { rough: 0.12, lamp: '#c79a5c', open: true })
  for (const sx of [-1, 1]) for (const sz of lite ? [-1, 1] : [-1, 0, 1]) p.box(x + sx * (w / 2 - 0.05), sill + 0.06, z + sz * (d / 2 - 0.05), 0.09, head - sill, 0.09, FRAME)
  p.box(x, floor, z - d / 2 - 0.02, 0.8, 1.95, 0.05, '#6f4a30')
  for (const sx of [-1, 1]) p.box(x + sx * (w / 2 + 0.12), sill + 0.02, z + 0.2, 0.26, 0.05, 0.9, '#a87b52', 0, { under: true })
  p.box(x, head, z, w + 0.7, 0.12, d + 0.7, '#e4ddcf', 0, { under: true, low: 0.85 })
  p.box(x, head + 0.12, z + 0.02, w + 0.5, 0.42, d + 0.42, ROOF, 0, { rough: 0.6 })
  p.box(x, head - 0.03, z, 0.5, 0.03, 0.9, '#fff3da', 0, { under: true, lamp: '#ffe0ae' })
  lights.halos.push({ at: [x, 1.7, z + d / 2 + 0.2], size: 2.6 })
  lights.pools.push({ at: [x, 0.2, z + 1.2], u: [3.6, 0, 0], v: [0, 0, -3], strength: 0.6 })
  const mast = z - d / 2 - 0.35
  p.tube([x + 0.7, floor, mast], [x + 0.7, 4.3, mast], 0.05, 0.04, lite ? 5 : 8, STEEL)
  for (const s of [-1, 1]) {
    p.tube([x + 0.7, 4.15, mast], [x + 0.7 + s * 0.45, 4.2, mast + 0.1], 0.025, 0.025, 4, STEEL)
    p.box(x + 0.7 + s * 0.45, 4.08, mast + 0.24, 0.13, 0.13, 0.36, WHITE, 0, { under: true, rough: 0.4 })
    p.box(x + 0.7 + s * 0.45, 4.1, mast + 0.43, 0.09, 0.09, 0.03, BLACK, 0, { rough: 0.15 })
  }
}

function roadMarks(p: Paint, lite: boolean) {
  const flat = (x: number, z: number, w: number, d: number, colour: string, y: number) => p.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], colour)
  const [near, far] = [ROAD.z - ROAD.width / 2, ROAD.z + ROAD.width / 2]
  for (let z = near + 0.75; z < far - 0.5; z += 1.06) flat(CROSSING.x, z, CROSSING.w, 0.52, '#dcd9cf', 0.06)
  for (const s of [-1, 1]) flat(CROSSING.x + s * (CROSSING.w / 2 + 1.1), ROAD.z - s * -2.35, 0.3, 4.1, '#dcd9cf', 0.06)
  for (const x of BREAKERS) {
    const bars = lite ? 10 : 20
    for (let i = 0; i < bars; i++) {
      const [z0, z1] = [near + 0.3 + (i * (ROAD.width - 0.6)) / bars, near + 0.3 + ((i + 1) * (ROAD.width - 0.6)) / bars]
      const c = i % 2 ? '#2a2a29' : YELLOW
      const ring: [number, number][] = [[-0.5, 0.04], [-0.2, 0.11], [0.2, 0.11], [0.5, 0.04]]
      for (let k = 0; k < 3; k++) p.quad([x + ring[k]![0], ring[k]![1], z1], [x + ring[k + 1]![0], ring[k + 1]![1], z1], [x + ring[k + 1]![0], ring[k + 1]![1], z0], [x + ring[k]![0], ring[k]![1], z0], c)
    }
  }
  const arrow = (x: number, z: number, dir: 1 | -1) => {
    const y = 0.075
    flat(x, z, 0.16, 1.7, '#dcd9cf', y)
    const [tip, base] = [z + dir * 1.75, z + dir * 0.8]
    const [a, b]: [P3, P3] = [[x - 0.42 * dir, y, base], [x + 0.42 * dir, y, base]]
    p.quad(a, b, [x, y, tip], [x, y, tip], '#dcd9cf')
  }
  for (const z of [15.5, -4, -22]) {
    if (z > -8) arrow(GATE.x - 2.3, z, -1)
    arrow(GATE.x + 2.3, z, 1)
  }
  for (let z = 12; z > -5; z -= 5) flat(GATE.x, z, 0.12, 2.4, '#d3d0c6', 0.072)
  for (const [s, end] of [[-1, -3.5], [1, -30]] as const) flat(GATE.x + s * 4.2, (14 + end) / 2, 0.1, 14 - end, '#d3d0c6', 0.072)
}

function streetItems(p: Paint, lite: boolean) {
  const sides = lite ? 5 : 8
  const y = FOOTPATH_HEIGHT
  for (const s of SIGNS) {
    if (s.y < 2 || s.text === 'Security') continue
    const wide = s.face ? [0] : [-s.w / 2 + 0.15, s.w / 2 - 0.15]
    for (const dx of wide) p.tube([s.x + dx, y, s.z - (s.face ? 0 : 0.06)], [s.x + dx, s.y + s.h / 2, s.z - (s.face ? 0 : 0.06)], 0.035, 0.035, sides, STEEL)
    if (s.face) p.box(s.x + 0.05, s.y - s.h / 2, s.z, 0.03, s.h, s.w, '#8d9296', 0, { under: true })
    else p.box(s.x, s.y - s.h / 2, s.z - 0.03, s.w, s.h, 0.04, '#8d9296', 0, { under: true })
  }
  for (const x of [-36, 14.6, 66])
    [ '#2f7a45', '#24588f' ].forEach((c, i) => {
      const at = x + i * 0.62
      p.tube([at, y + 0.1, WALL_Z + 0.75], [at, y + 0.85, WALL_Z + 0.75], 0.2, 0.25, lite ? 6 : 10, c, true, { rough: 0.5 })
      p.box(at, y, WALL_Z + 0.75, 0.08, 0.1, 0.3, STEEL)
    })
  for (const s of [-1, 1])
    for (const k of [0.8, 1.7]) {
      const x = GATE.x + s * (GATE.width / 2 + k)
      p.tube([x, y, KERB_Z - 0.35], [x, y + 0.75, KERB_Z - 0.35], 0.07, 0.07, sides, BLACK, true)
      p.tube([x, y + 0.5, KERB_Z - 0.35], [x, y + 0.62, KERB_Z - 0.35], 0.078, 0.078, sides, YELLOW)
    }
}

export function drawGatePost(p: Paint, lights: Lights, lite: boolean) {
  cabin(p, lights, lite)
  for (const b of BARRIERS) barrier(p, b, lite)
  roadMarks(p, lite)
  streetItems(p, lite)
}

export function signGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const n = SIGNS.length
  g.setAttribute('position', new THREE.Float32BufferAttribute(SIGNS.flatMap((s) => {
    const [y0, y1, a] = [s.y - s.h / 2, s.y + s.h / 2, s.w / 2]
    return s.face ? [s.x, y0, s.z - a, s.x, y0, s.z + a, s.x, y1, s.z + a, s.x, y1, s.z - a] : [s.x - a, y0, s.z, s.x + a, y0, s.z, s.x + a, y1, s.z, s.x - a, y1, s.z]
  }), 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(SIGNS.flatMap((s) => Array<number[]>(4).fill(s.face ? [-1, 0, 0] : [0, 0, 1]).flat()), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(SIGNS.flatMap((_, i) => [0, 1 - (i + 1) / n, 1, 1 - (i + 1) / n, 1, 1 - i / n, 0, 1 - i / n]), 2))
  g.setIndex(SIGNS.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)))
  return g
}

export function signTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  const [w, h] = [512, 96]
  ;[c.width, c.height] = [w, h * SIGNS.length]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  SIGNS.forEach((s, i) => {
    g.fillStyle = s.back
    g.fillRect(0, i * h, w, h)
    g.strokeStyle = s.ink
    g.lineWidth = 3
    g.strokeRect(7, i * h + 7, w - 14, h - 14)
    const squeeze = w / h / (s.w / s.h)
    g.save()
    g.translate(w / 2, i * h + h / 2 + 3)
    g.scale(squeeze, 1)
    g.fillStyle = s.ink
    g.font = '700 54px "Segoe UI", system-ui, sans-serif'
    g.fillText(s.text, 0, 0, (w * 0.88) / squeeze)
    g.restore()
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
