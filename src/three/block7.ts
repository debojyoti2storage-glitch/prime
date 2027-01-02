// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { isLit } from '../lib/daylight'
import type { Point } from './plane'
import { drawRestaurant } from './mallRestaurant'
import { MALL, MALL_TOP, TOWER } from './site'
import { drawBlock } from './streetBlocks'
import { Face, Paint, type P3 } from './streetKit'

const LEVELS = [0, 4.5, 9, 13.5, 18, MALL_TOP]
const [STONE, TRIM, FRAME, GLASS, ACCENT, SOLE] = ['#d3cabb', '#ece7dc', '#3d434a', ['#50707f', '#5a7a88', '#486674'], '#40357f', '#77736c']
const LAMPS = ['#e0a860', '#d9b98a', '#c98f4e', '#cfc0a4']
export const SIGN = { x: 56.8, y: 22.6, w: 25, h: 5.4, out: 0.5 }

const up = (p: Point, y: number): P3 => [p.x, y, p.z]

function plate(p: Paint, outline: Point[], y: number, colour: string, down = false) {
  const flat = outline.map((q) => new THREE.Vector2(q.x, -q.z))
  for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
    const [a, b, c] = t.map((i) => flat[i!]!) as [THREE.Vector2, THREE.Vector2, THREE.Vector2]
    const left = b.clone().sub(a).cross(c.clone().sub(a)) > 0
    const [q, r] = left !== down ? [b, c] : [c, b]
    p.quad([a.x, y, -a.y], [q.x, y, -q.y], [r.x, y, -r.y], [r.x, y, -r.y], colour)
  }
}

function glassStorey(f: Face, long: number, k: number, side: number, lite: boolean) {
  const [y0, y1] = [LEVELS[k]! + (k ? 0.4 : 0.25), LEVELS[k + 1]! - 0.75]
  const panes = Math.round(long / (lite ? 3.4 : 1.7))
  const step = long / panes
  for (let i = 0; i < panes; i++) {
    const shop = Math.floor((i * step) / 6.8)
    const lit = k < 2 || isLit(`mall/${k}/${side}`, shop)
    const glass = GLASS[(shop * 2 + i + k) % GLASS.length]!
    const [m0, m1] = [y0 + 0.7 + ((i * 7 + k * 3) % 4) * 0.22, y1 - (k === 4 ? 4 : 0.9)]
    for (const [a, b, lamp] of [[y0, m0, lit ? '#5a3a1e' : '#1c1712'], [m0, m1, lit ? LAMPS[(shop + k) % LAMPS.length] : '#2e261d'], [m1, y1, lit ? '#8a6238' : '#1c1712']] as const)
      f.front(i * step, (i + 1) * step, a, b, 0.02, glass, { lamp, rough: 0.12 })
    f.front(i * step - 0.04, i * step + 0.04, y0, y1, 0.08, FRAME)
  }
  for (const y of k === 4 ? [y0 + 2.6, y0 + 5.2] : [y1 - 0.9]) f.front(0, long, y - 0.04, y + 0.04, 0.08, FRAME)
}

function drawMall(p: Paint, lite: boolean) {
  const n = MALL.length
  MALL.forEach((a, i) => {
    const b = MALL[(i + 1) % n]!
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    const f = new Face(p, a.x, a.z, { x: (b.x - a.x) / long, z: (b.z - a.z) / long })
    const [road, side] = [i === 0, i === n - 1]
    for (let k = 0; k < 5; k++) {
      if (road || (side && k < 4)) glassStorey(f, long, k, i, lite)
      else f.front(0, long, LEVELS[k]!, LEVELS[k + 1]!, 0, STONE, { low: k ? 1 : 0.85 })
      const y = LEVELS[k + 1]!
      f.block(0, long, y - 0.75, y + (k === 4 ? 1 : 0.4), 0, 0.22, TRIM)
    }
    f.front(0, long, 0, 0.3, 0.1, SOLE, { low: 0.75 })
    f.level(0, long, 0.3, 0, 0.1, SOLE)
    p.quad(f.at(long, MALL_TOP, -0.2), f.at(0, MALL_TOP, -0.2), f.at(0, MALL_TOP + 1, -0.2), f.at(long, MALL_TOP + 1, -0.2), STONE)
    f.level(0, long, MALL_TOP + 1, -0.2, 0, TRIM)
    if (!road && !side) return
    const bays = Math.max(1, Math.round(long / 10))
    for (let c = 0; c <= bays; c++) {
      const s = 0.35 + ((long - 0.7) * c) / bays
      f.block(s - 0.35, s + 0.35, 0, MALL_TOP - 0.7, 0, 0.3, c === 0 || c === bays ? ACCENT : TRIM)
    }
  })
  plate(p, MALL, MALL_TOP + 0.05, '#a9a69e')

  const front = MALL[0]!.z
  const door = new Face(p, SIGN.x, front, { x: 1, z: 0 })
  door.block(-6, 6, 0, 3.7, 0, 0.35, FRAME, false)
  door.front(-5.8, 5.8, 0.1, 3.5, 0.37, '#8fa9b2', { lamp: '#fff0d2', rough: 0.1 })
  for (let i = -3; i <= 3; i++) door.front(i * 1.9 - 0.05, i * 1.9 + 0.05, 0.1, 3.5, 0.4, FRAME)
  const roof = [{ x: SIGN.x - 8, z: front }, { x: SIGN.x, z: front + 5.2 }, { x: SIGN.x + 8, z: front }]
  plate(p, roof, 4.9, TRIM)
  plate(p, roof, 4.4, '#f3e7cf', true)
  for (const [a, b] of [[roof[0]!, roof[1]!], [roof[1]!, roof[2]!]] as const) p.quad(up(a, 4.4), up(b, 4.4), up(b, 4.9), up(a, 4.9), ACCENT)
  p.tube([SIGN.x, 0, front + 4.3], [SIGN.x, 4.4, front + 4.3], 0.16, 0.16, lite ? 6 : 12, TRIM)

  door.block(-SIGN.w / 2, SIGN.w / 2, SIGN.y - SIGN.h / 2, SIGN.y + SIGN.h / 2, 0, SIGN.out - 0.02, ACCENT)
  door.front(-SIGN.w / 2, SIGN.w / 2, SIGN.y - SIGN.h / 2, SIGN.y + SIGN.h / 2, SIGN.out, ACCENT, { lamp: '#3a2f80' })
  p.box(56.6, MALL_TOP, -1.5, 13.6, 1.5, 13.6, '#7f9ba6', 0, { lamp: '#7d6038', rough: 0.15 })
  for (const [x, z] of [[53, -12], [57, -12], [53, -16], [57, -16], [61, -12]] as const) p.box(x, MALL_TOP, z, 2.4, 1.8, 2.4, '#b9bcbd')
}

export function block7Geometry(lite: boolean): THREE.BufferGeometry {
  const p = new Paint()
  drawMall(p, lite)
  drawRestaurant(p, lite)
  drawBlock(p, TOWER, lite)
  return p.build()
}

export function signTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [1024, 220]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.textAlign = 'center'
  g.fillStyle = '#fff6e0'
  g.font = '600 104px Georgia, serif'
  g.fillText('Shops · Cinema · Homes', 512, 112, 980)
  g.font = '600 58px system-ui, sans-serif'
  g.fillStyle = '#ffd98a'
  g.fillText('Block 7, proposed', 512, 188)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const BOXES = [
  new THREE.Box3(new THREE.Vector3(26, 0, -33), new THREE.Vector3(51, 50, 18.6)),
  new THREE.Box3(new THREE.Vector3(26, 0, -48), new THREE.Vector3(93, 31, 18.6)),
]
const [ray, hit, OURS] = [new THREE.Ray(), new THREE.Vector3(), new THREE.Vector3(0, 17, 0)]
export function hidesOurs(eye: THREE.Vector3): boolean {
  ray.origin.copy(eye)
  ray.direction.copy(OURS).sub(eye).normalize()
  const far = eye.distanceTo(OURS)
  return BOXES.some((b) => b.containsPoint(eye) || (ray.intersectBox(b, hit) !== null && hit.distanceTo(eye) < far))
}
