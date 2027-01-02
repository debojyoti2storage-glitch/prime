// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { isLit } from '../lib/daylight'
import { windowColour } from './lamps'
import { HOUSES, RAILWAY, SHEDS, type House } from './neighbourhood'
import { seeded } from './plane'
import { Face, Paint } from './streetKit'

const WALLS = ['#e2d0b4', '#e6e1d6', '#e3c6ba', '#ebe6da', '#d8c4a0', '#d3dbd8', '#e4d6a2', '#e3c8c3', '#edeae2', '#c9d3da']
const TIN = ['#8d5d4c', '#7f7a74', '#96694f', '#6f7f90', '#8b8680', '#75665c']
const TILE = ['#a5472f', '#ad5035', '#94402e']

export interface HouseStyle {
  roof: 'flat' | 'gable' | 'lean'
  wall: string
  cover: string
  chance: number
}

export function houseStyle(i: number): HouseStyle {
  const rand = seeded(97 + i * 131)
  rand()
  const [a, b, c, d] = [rand(), rand(), rand(), rand()]
  const tall = HOUSES[i % HOUSES.length]!.h > 4.6
  const roof = tall || a < 0.34 ? 'flat' : a < 0.82 ? 'gable' : 'lean'
  const covers = b < 0.62 ? TIN : TILE
  return { roof, wall: WALLS[Math.floor(c * WALLS.length)]!, cover: covers[Math.floor(d * covers.length)]!, chance: b }
}

function faces(p: Paint, h: House): { face: Face; length: number }[] {
  const [cos, sin] = [Math.cos(h.turn), Math.sin(h.turn)]
  const at = (x: number, z: number) => [h.cx + x * cos - z * sin, h.cz + x * sin + z * cos] as const
  const [a, b] = [h.w / 2, h.d / 2]
  return [
    { face: new Face(p, ...at(-a, b), { x: cos, z: sin }), length: h.w },
    { face: new Face(p, ...at(a, -b), { x: -cos, z: -sin }), length: h.w },
    { face: new Face(p, ...at(a, b), { x: sin, z: -cos }), length: h.d },
    { face: new Face(p, ...at(-a, -b), { x: -sin, z: cos }), length: h.d },
  ]
}

function gable(p: Paint, h: House, rise: number, eaves: number, wall: string, cover: string, lite: boolean, laid = false) {
  const [cos, sin] = [Math.cos(h.turn), Math.sin(h.turn)]
  const long = h.w >= h.d
  const at = (l: number, y: number, s: number): [number, number, number] => {
    const [x, z] = long ? [l, s] : [-s, l]
    return [h.cx + x * cos - z * sin, y, h.cz + x * sin + z * cos]
  }
  const [a, b] = long ? [h.w / 2, h.d / 2] : [h.d / 2, h.w / 2]
  const [ea, eb] = [a + eaves, b + eaves]
  const drop = h.h - (rise * eaves) / b
  const top = h.h + rise
  const rows = TILE.includes(cover) ? 5 : 1
  const waves = Math.round((ea * 2) / (rows > 1 ? 0.6 : 0.42)) * 2
  for (const e of [1, -1]) {
    if (!laid) {
      p.quad(at(-e * ea, drop, e * eb), at(e * ea, drop, e * eb), at(e * ea, top, 0), at(-e * ea, top, 0), cover, { low: 0.88 })
      continue
    }
    const spot = (k: number, r: number) => at(e * ea * ((2 * k) / waves - 1), drop + ((top - drop) * r) / rows + (k % 2) * 0.07, e * eb * (1 - r / rows))
    for (let r = 0; r < rows; r++) for (let k = 0; k < waves; k++) p.quad(spot(k, r), spot(k + 1, r), spot(k + 1, r + 1), spot(k, r + 1), cover, rows > 1 ? { low: 1.12 - ((k + r * 3) % 5) * 0.05, high: 0.66 } : { low: 0.9 })
  }
  for (const e of [-1, 1]) {
    const [s, t] = [e * b, -e * b]
    p.quad(at(e * a, h.h, s), at(e * a, h.h, t), at(e * a, top, 0), at(e * a, top, 0), wall)
    if (!lite) p.quad(at(-e * ea, drop - 0.06, e * eb), at(-e * ea, top - 0.06, 0), at(e * ea, top - 0.06, 0), at(e * ea, drop - 0.06, e * eb), cover, { low: 0.4, high: 0.4 })
  }
}

function drawHouse(p: Paint, h: House, i: number, simple: boolean) {
  const lite = simple || Math.hypot(h.cx, h.cz) > 210
  const style = houseStyle(i)
  const close = Math.hypot(h.cx, h.cz) < (simple ? 110 : 170)
  const flat = style.roof === 'flat'
  const parapet = flat ? 0.7 : 0
  const storeys = h.h > 5.6 ? 2 : 1
  const storey = h.h / storeys
  faces(p, h).forEach(({ face, length }, side) => {
    face.front(0, length, -0.2, h.h + parapet, 0, style.wall, { low: 0.72 })
    if (lite && !close) return
    if (side > 1 && !close) return
    const n = Math.max(1, Math.floor(length / 3.2))
    for (let f = 0; f < storeys; f++) {
      for (let k = 0; k < n; k++) {
        const s = ((k + 0.5) * length) / n
        const door = f === 0 && side === 0 && k === i % n
        const lamp = isLit(`house ${i}/${side}`, f * 7 + k) && (i + k + side) % 2 === 0 ? windowColour(i + k, true, true) : undefined
        if (door) face.front(s - 0.5, s + 0.5, 0, 2.05, 0.05, '#5d4636')
        else face.front(s - 0.55, s + 0.55, f * storey + 1, f * storey + 2.1, 0.05, '#4b535a', { lamp, rough: 0.4 })
        if (close && !lite) face.block(s - 0.75, s + 0.75, f * storey + 2.25, f * storey + 2.33, 0, 0.5, '#a8a49b')
      }
      if (flat && close && !lite) face.block(0, length, (f + 1) * storey - 0.12, (f + 1) * storey + 0.06, 0, 0.08, '#c2bdb1', false)
    }
    if (flat && !lite) p.quad(face.at(length, h.h, -0.2), face.at(0, h.h, -0.2), face.at(0, h.h + parapet, -0.2), face.at(length, h.h + parapet, -0.2), style.wall, { low: 0.7, high: 0.85 })
    if (flat && !lite) face.level(0, length, h.h + parapet, -0.2, 0, '#c2bdb1')
  })
  if (flat) {
    p.box(h.cx, h.h - 0.1, h.cz, h.w - 0.1, 0.12, h.d - 0.1, ['#a6a198', '#98948c', '#b0a696'][i % 3]!, h.turn, { low: 0.9 })
    const [cos, sin] = [Math.cos(h.turn), Math.sin(h.turn)]
    const spot = (x: number, z: number) => [h.cx + x * cos - z * sin, h.cz + x * sin + z * cos] as const
    const [sx, sz] = spot(h.w * 0.22, -h.d * 0.2)
    if (storeys > 1 && !lite) p.box(sx, h.h, sz, 2.6, 2.3, 2.8, style.wall, h.turn, { low: 0.85 })
    const [tx, tz] = spot(-h.w * 0.25, h.d * 0.2)
    if (style.chance < 0.7 && (close || !lite)) p.tube([tx, h.h, tz], [tx, h.h + 1.3, tz], 0.55, 0.5, close && !lite ? 8 : 5, '#2f3336', true)
  } else gable(p, h, style.roof === 'lean' ? 0.6 : Math.min(h.w, h.d) * 0.22, 0.45, style.wall, style.cover, lite, close && !lite)
}

function drawShed(p: Paint, h: House, i: number, lite: boolean) {
  const wall = ['#b9b4aa', '#aeb0b0', '#c0b7a6'][i % 3]!
  const across = Math.min(h.w, h.d)
  const bays = Math.max(1, Math.round(across / 16))
  const [cos, sin] = [Math.cos(h.turn), Math.sin(h.turn)]
  faces(p, h).forEach(({ face, length }) => {
    face.front(0, length, -0.2, h.h, 0, wall, { low: 0.75 })
    if (length < 20) return
    const n = lite ? 0 : Math.floor(length / 7)
    for (let k = 0; k < n; k++) face.front(((k + 0.5) * length) / n - 1.7, ((k + 0.5) * length) / n + 1.7, h.h * 0.62, h.h * 0.8, 0.08, '#59636a', { rough: 0.5 })
    for (let k = 1; k <= n; k++) face.front((k * length) / n - 0.2, (k * length) / n + 0.2, 0, h.h, 0.07, wall, { low: 0.65, high: 0.85 })
    face.front(length * 0.3, length * 0.3 + 4.5, 0, Math.min(4.5, h.h * 0.7), 0.1, '#6b7378')
  })
  const deep = h.w >= h.d
  for (let k = 0; k < bays; k++) {
    const s = ((k + 0.5) / bays - 0.5) * across
    const [x, z] = deep ? [0, s] : [s, 0]
    const bay: House = { ...h, cx: h.cx + x * cos - z * sin, cz: h.cz + x * sin + z * cos, w: deep ? h.w : across / bays, d: deep ? across / bays : h.d }
    gable(p, bay, Math.min(2.4, (across / bays) * 0.14), 0.3, wall, h.roof, lite)
    if (!lite && h.h > 6) p.box(bay.cx, h.h + Math.min(2.4, (across / bays) * 0.14) - 0.2, bay.cz, deep ? h.w * 0.92 : 1.6, 0.9, deep ? 1.6 : h.d * 0.92, '#a3a7a9', h.turn, { low: 0.7 })
  }
}

function drawRailway(p: Paint, lite: boolean) {
  const side = (k: number) => (k - (RAILWAY.tracks - 1) / 2) * RAILWAY.spacing
  for (let k = 0; k < RAILWAY.tracks; k++)
    for (const g of [-0.84, 0.84]) p.box(0, 0.05, RAILWAY.z + side(k) + g, 1000, 0.17, 0.1, '#7c746e', 0, { rough: 0.45 })
  const reach = RAILWAY.width / 2 - 0.6
  for (let i = -6; i <= 6; i++) {
    const x = RAILWAY.firstMast + i * RAILWAY.mastStep
    for (const e of [-1, 1]) {
      p.box(x, -0.1, RAILWAY.z + e * reach, 0.3, 7.6, 0.3, '#878c90')
      p.box(x, 5.4, RAILWAY.z + e * (reach - 1.4), 0.08, 0.08, 2.9, '#878c90', 0, { under: true })
    }
    for (const y of [6.7, 7.4]) p.box(x, y, RAILWAY.z, 0.12, 0.1, reach * 2, '#878c90', 0, { under: true })
    for (let k = 0; k < (lite ? 0 : 12); k++) {
      const z = RAILWAY.z + ((k + 0.5) / 12 - 0.5) * reach * 2
      const s = k % 2 ? 1 : -1
      p.tube([x, 6.75, z - (s * reach) / 12], [x, 7.42, z + (s * reach) / 12], 0.04, 0.04, 3, '#878c90')
    }
  }
}

export function townGeometry(lite: boolean): THREE.BufferGeometry {
  const p = new Paint()
  SHEDS.forEach((h, i) => (Math.max(h.w, h.d) < 15 ? drawHouse(p, h, i, lite) : drawShed(p, h, i, lite)))
  HOUSES.forEach((h, i) => drawHouse(p, h, i, lite))
  drawRailway(p, lite)
  return p.build()
}
