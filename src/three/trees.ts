// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { photo } from '../lib/photos'
import { seeded } from './plane'

type V = THREE.Vector3
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const UP = v3(0, 1, 0)

const CELL = {
  broad: [0.004, 0.004, 0.496, 0.496],
  fine: [0.504, 0.004, 0.996, 0.496],
  frond: [0.004, 0.504, 0.996, 0.746],
  bark: [0.01, 0.76, 0.49, 0.99],
  rings: [0.51, 0.76, 0.74, 0.99],
  solid: [0.8, 0.8, 0.95, 0.95],
} as const
type Cell = keyof typeof CELL

class Leaves {
  private position: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private color: number[] = []
  private index: number[] = []

  corner(p: V, n: V, cell: Cell, u: number, v: number, c: THREE.Color, shade: number): number {
    const [l, t, r, b] = CELL[cell]
    this.position.push(p.x, p.y, p.z)
    this.normal.push(n.x, n.y, n.z)
    this.uv.push(l + (r - l) * u, t + (b - t) * v)
    this.color.push(c.r * shade, c.g * shade, c.b * shade)
    return this.position.length / 3 - 1
  }
  face(...i: number[]) {
    this.index.push(...i)
  }

  tube(from: V, to: V, r1: number, r2: number, sides: number, cell: Cell, c: THREE.Color, low = 1, high = 1) {
    const axis = to.clone().sub(from).normalize()
    const u = v3(1, 0, 0).cross(axis).normalize()
    if (!u.lengthSq()) u.set(0, 0, 1)
    const w = axis.clone().cross(u)
    const start = this.position.length / 3
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2
      const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a))
      this.corner(from.clone().addScaledVector(n, r1), n, cell, k / sides, 1, c, low)
      this.corner(to.clone().addScaledVector(n, r2), n, cell, k / sides, 0, c, high)
    }
    for (let k = 0; k < sides; k++) {
      const i = start + k * 2
      this.face(i, i + 2, i + 3, i, i + 3, i + 1)
    }
  }

  core(centre: V, r: V, c: THREE.Color, shade: number) {
    const ends = [v3(1, 0, 0), v3(0, 0, 1), v3(-1, 0, 0), v3(0, 0, -1)].map((n) => this.corner(centre.clone().add(n.clone().multiply(r)), n, 'solid', 0.5, 0.5, c, shade))
    const top = this.corner(centre.clone().add(v3(0, r.y, 0)), UP, 'solid', 0.5, 0.5, c, shade * 1.5)
    const foot = this.corner(centre.clone().add(v3(0, -r.y, 0)), v3(0, -1, 0), 'solid', 0.5, 0.5, c, shade * 0.6)
    for (let k = 0; k < 4; k++) this.face(ends[(k + 1) % 4]!, ends[k]!, top, ends[k]!, ends[(k + 1) % 4]!, foot)
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}

interface Species {
  cell: 'broad' | 'fine'
  leaf: string
  bark: string
  crown: { y: number; r: number; h: number }
  clumps: number
  fork: number
  trunk: number
  blossom?: [string, number]
}

export const SPECIES: Species[] = [
  { cell: 'broad', leaf: '#55723a', bark: '#7d6d5d', crown: { y: 4.7, r: 2.7, h: 2.25 }, clumps: 11, fork: 2, trunk: 0.24 },
  { cell: 'fine', leaf: '#6f8745', bark: '#857767', crown: { y: 5.2, r: 3.5, h: 1.35 }, clumps: 12, fork: 2.3, trunk: 0.27, blossom: ['#e2482c', 0.5] },
  { cell: 'fine', leaf: '#4f6d3a', bark: '#74675a', crown: { y: 5.1, r: 2, h: 2.75 }, clumps: 11, fork: 2.4, trunk: 0.2 },
  { cell: 'broad', leaf: '#4a7038', bark: '#74675a', crown: { y: 4.3, r: 0.95, h: 3.7 }, clumps: 9, fork: 1.1, trunk: 0.14 },
  { cell: 'broad', leaf: '#5f8040', bark: '#857767', crown: { y: 3.5, r: 2.1, h: 1.6 }, clumps: 9, fork: 1.5, trunk: 0.16, blossom: ['#d65a96', 0.6] },
]

function directions(n: number, floor: number): V[] {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * (1 - floor)
    const a = i * 2.39996
    const r = Math.sqrt(1 - y * y)
    return v3(Math.cos(a) * r, y, Math.sin(a) * r)
  })
}

interface CardLook {
  cell: 'broad' | 'fine'
  colour: THREE.Color
  shade: (p: V) => number
  round: V
}

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
const [cn, cu, cw, cx, cy, cp, cs] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [V, V, V, V, V, V, V]
const ASIDE = v3(1, 0, 0)

function card(g: Leaves, rand: () => number, at: V, out: V, half: number, { cell, colour, shade, round }: CardLook) {
  const n = cn.set(rand() - 0.5, rand() - 0.35, rand() - 0.5).multiplyScalar(1.1).add(out).normalize()
  const u = cu.crossVectors(Math.abs(n.y) > 0.95 ? ASIDE : UP, n).normalize()
  const w = cw.crossVectors(n, u)
  const spin = rand() * Math.PI * 2
  const x = cx.copy(u).multiplyScalar(Math.cos(spin)).addScaledVector(w, Math.sin(spin))
  const y = cy.copy(w).multiplyScalar(Math.cos(spin)).addScaledVector(u, -Math.sin(spin))
  const flip = rand() < 0.5
  const vary = 0.62 + rand() * 0.62
  let first = 0
  for (let k = 0; k < 4; k++) {
    const [p, q] = CORNERS[k]!
    const c = cp.copy(at).addScaledVector(x, p * half).addScaledVector(y, q * half)
    const soft = cs.copy(c).sub(round).normalize().addScaledVector(out, 0.5).addScaledVector(UP, 0.25).normalize()
    const i = g.corner(c, soft, cell, (flip ? -p : p) * 0.5 + 0.5, q * 0.5 + 0.5, colour, shade(c) * vary)
    if (k === 0) first = i
  }
  g.face(first, first + 1, first + 2, first, first + 2, first + 3)
}

export function treeGeometry(kind: number, lite: boolean): THREE.BufferGeometry {
  const s = SPECIES[kind]!
  const rand = seeded(100 + kind * 17)
  rand()
  const g = new Leaves()
  const [leaf, bark] = [new THREE.Color(s.leaf), new THREE.Color(s.bark)]
  const petals = s.blossom && new THREE.Color(s.blossom[0])
  const middle = v3(0, s.crown.y, 0)
  const size = v3(s.crown.r, s.crown.h, s.crown.r)
  const shade = (p: V) => {
    const d = p.clone().sub(middle).divide(size)
    const deep = Math.min(1, d.length())
    const high = THREE.MathUtils.clamp(d.y * 0.5 + 0.5, 0, 1)
    return (0.3 + 0.75 * deep * deep) * (0.45 + 0.75 * high)
  }
  const look: CardLook = { cell: s.cell, colour: leaf, shade, round: v3(0, s.crown.y - s.crown.h * 0.35, 0) }

  const bend = v3((rand() - 0.5) * 0.3, s.fork * 0.55, (rand() - 0.5) * 0.3)
  const fork = v3((rand() - 0.5) * 0.35, s.fork, (rand() - 0.5) * 0.35)
  const sides = lite ? 4 : 7
  g.tube(v3(0, -0.15, 0), bend, s.trunk * 1.35, s.trunk * 0.9, sides, 'bark', bark, 0.7, 0.95)
  g.tube(bend, fork, s.trunk * 0.9, s.trunk * 0.78, sides, 'bark', bark, 0.95, 0.8)

  const heads = directions(lite ? 6 : s.clumps, -0.45)
  const reach = lite ? 0.56 : 0.62
  heads.forEach((d, i) => {
    const wobble = 0.85 + rand() * 0.3
    const c = d.clone().multiply(size).multiplyScalar(reach * wobble).add(middle)
    if (!lite || i % 2 === 0) {
      const mid = fork.clone().lerp(c, 0.5).add(v3(0, -0.25, 0))
      g.tube(fork, mid, s.trunk * 0.5, s.trunk * 0.3, lite ? 3 : 4, 'bark', bark, 0.75, 0.6)
      g.tube(mid, c, s.trunk * 0.3, s.trunk * 0.08, 3, 'bark', bark, 0.6, 0.45)
    }
    const r = size.clone().multiplyScalar(lite ? 0.55 : 0.46)
    g.core(c, r.clone().multiplyScalar(0.55), leaf, 0.3)
    for (const e of directions(lite ? 12 : 14, -0.7)) {
      const at = e.clone().applyAxisAngle(UP, i * 1.3).multiply(r).multiplyScalar(0.72 + rand() * 0.4).add(c)
      const flower = petals && at.y > middle.y - size.y * 0.2 && rand() < s.blossom![1]
      card(g, rand, at, e, (lite ? 0.86 : 0.6) * (0.75 + rand() * 0.5) * (flower ? 0.72 : 1), flower ? { ...look, cell: 'broad', colour: petals } : look)
    }
  })
  return g.build()
}

export function farTreeGeometry(lite: boolean): THREE.BufferGeometry {
  const rand = seeded(61)
  rand()
  const g = new Leaves()
  const leaf = new THREE.Color('#55703a')
  const [middle, r] = [v3(0, 3.5, 0), v3(2.6, 2.3, 2.5)]
  const shade = (p: V) => 0.42 + 0.72 * THREE.MathUtils.clamp((p.y - 1) / 5, 0, 1)
  g.core(middle, r.clone().multiplyScalar(0.82), leaf, 0.5)
  g.tube(v3(0, -0.2, 0), v3(0, 2.6, 0), 0.26, 0.18, 3, 'bark', new THREE.Color('#75675a'), 0.6, 0.6)
  for (const d of directions(lite ? 9 : 12, -0.55))
    card(g, rand, d.clone().multiply(r).multiplyScalar(0.72).add(middle), d, lite ? 1.6 : 1.35, { cell: 'broad', colour: leaf, shade, round: v3(0, 2.8, 0) })
  const [branch, b] = [v3(1.9, 2.5, 0.9), v3(1.6, 1.2, 1.5)]
  for (const d of directions(lite ? 3 : 5, -0.3))
    card(g, rand, d.clone().multiply(b).multiplyScalar(0.7).add(branch), d, lite ? 1.3 : 1.05, { cell: 'broad', colour: leaf, shade, round: v3(0, 2, 0) })
  return g.build()
}

export function bushGeometry(lite: boolean): THREE.BufferGeometry {
  const rand = seeded(83)
  rand()
  const g = new Leaves()
  const leaf = new THREE.Color('#6a8745')
  const shade = (p: V) => 0.4 + 0.75 * THREE.MathUtils.clamp(p.y / 1.9, 0, 1)
  for (const [x, z, r, h] of [[0, 0, 1.05, 1.25], [0.95, 0.35, 0.75, 0.85], [-0.75, -0.5, 0.8, 0.95]] as const) {
    const [middle, size] = [v3(x, h * 0.62, z), v3(r, h * 0.62, r)]
    g.core(middle, size.clone().multiplyScalar(0.8), leaf, 0.34)
    for (const [k, d] of directions(lite ? 7 : 17, -0.5).entries())
      card(g, rand, d.clone().multiply(size).multiplyScalar(0.72 + rand() * 0.42).add(middle), d, (lite ? 0.75 : 0.52) * (0.8 + rand() * 0.5), { cell: k % 3 ? 'broad' : 'fine', colour: leaf, shade, round: v3(x, 0, z) })
  }
  return g.build()
}

export const PALM_HEIGHT = 6
export function palmGeometry(lite: boolean): THREE.BufferGeometry {
  const rand = seeded(77)
  rand()
  const g = new Leaves()
  const [bark, shaft] = [new THREE.Color('#827f7a'), new THREE.Color('#67784f')]
  const sides = lite ? 5 : 9
  const lean = (y: number) => v3(0.18 * (y / PALM_HEIGHT) ** 2, y, 0)
  const knots = lite ? [0, 2.4, PALM_HEIGHT - 1] : [0, 0.6, 1.7, 2.9, 4, PALM_HEIGHT - 1]
  const girth = (y: number) => 0.18 - 0.013 * y + 0.08 * Math.exp(-y * 3)
  for (let i = 1; i < knots.length; i++) g.tube(lean(knots[i - 1]!), lean(knots[i]!), girth(knots[i - 1]!), girth(knots[i]!), sides, 'rings', bark, i === 1 ? 0.75 : 1, 1)
  g.tube(lean(PALM_HEIGHT - 1), lean(PALM_HEIGHT - 0.6), 0.13, 0.17, sides, 'solid', shaft, 0.75, 0.95)
  g.tube(lean(PALM_HEIGHT - 0.6), lean(PALM_HEIGHT + 0.25), 0.17, 0.06, sides, 'solid', shaft, 0.95, 0.8)

  const fronds = lite ? 11 : 16
  const steps = lite ? 5 : 7
  for (let k = 0; k < fronds; k++) {
    const age = k / (fronds - 1)
    const a = k * 2.39996 + rand() * 0.3
    const flat = v3(Math.cos(a), 0, Math.sin(a))
    const side = v3(-Math.sin(a), 0, Math.cos(a))
    const colour = new THREE.Color('#5d7d42').lerp(new THREE.Color(age > 0.93 ? '#857353' : '#45653a'), age > 0.93 ? 0.75 : age)
    const length = 2.6 + rand() * 0.5 - (age < 0.1 ? 0.7 : 0)
    let pitch = 1.35 - age * 1.55
    const spine = [lean(PALM_HEIGHT - 0.15 + (1 - age) * 0.3)]
    for (let i = 1; i <= steps; i++) {
      const p = spine[i - 1]!.clone()
      spine.push(p.addScaledVector(flat, (Math.cos(pitch) * length) / steps).addScaledVector(UP, (Math.sin(pitch) * length) / steps))
      pitch -= (0.95 + age * 0.35) / steps + (i / steps) * 0.14
    }
    for (const droop of lite ? [0.75] : [0.25, 1.05])
      for (const e of [-1, 1]) {
        const ids = spine.map((p, i) => {
          const t = i / steps
          const w = 0.64 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.72)) ** 0.7
          const edge = p.clone().addScaledVector(side, e * w * Math.cos(droop)).addScaledVector(UP, -w * Math.sin(droop))
          const n = UP.clone().addScaledVector(side, e * 0.5).addScaledVector(flat, 0.3).normalize()
          const deep = 0.5 + 0.6 * t
          return [g.corner(p, n, 'frond', t, 0, colour, deep * 0.9), g.corner(edge, n, 'frond', t, 1, colour, deep * (droop > 1 ? 0.75 : 1.05))] as const
        })
        for (let i = 0; i < steps; i++) g.face(ids[i]![0], ids[i + 1]![0], ids[i + 1]![1], ids[i]![0], ids[i + 1]![1], ids[i]![1])
      }
  }
  return g.build()
}

export interface Plant {
  x: number
  z: number
  size: [number, number, number]
  tone: number
  bloom?: number
  petals?: string
  y?: number
}

export function plantGeometry(spots: Plant[], lite: boolean): THREE.BufferGeometry {
  const rand = seeded(29)
  rand()
  const g = new Leaves()
  const [cool, warm] = [new THREE.Color('#3d5a35'), new THREE.Color('#75864c')]
  const blossom = [new THREE.Color('#b23a72'), new THREE.Color('#c9538a')]
  for (const { x, z, size: [w, h, d], tone, bloom = 0, petals, y = 0 } of spots) {
    const colour = cool.clone().lerp(warm, tone)
    const middle = v3(x, y + h * 0.5, z)
    const r = v3(w, h * 0.5, d)
    const own = petals ? new THREE.Color(petals) : null
    const shade = (p: V) => 0.45 + 0.65 * THREE.MathUtils.clamp((p.y - y) / h, 0, 1)
    g.core(middle, r.clone().multiplyScalar(0.95), colour, 0.42)
    const half = Math.min(0.42, Math.min(w, d) * 0.62)
    for (const e of directions(petals ? (lite ? 6 : 12) : lite ? 10 : 22, -0.75)) {
      const box = e.clone().divideScalar(Math.max(Math.abs(e.x), Math.abs(e.y), Math.abs(e.z)))
      const at = e.clone().lerp(box, w > d * 1.5 ? 0.75 : 0.1).multiply(r).multiplyScalar(0.86).add(middle)
      const flower = bloom > 0 && e.y > -0.2 && rand() < bloom
      card(g, rand, flower ? at.clone().addScaledVector(e, 0.06) : at, e, half * (lite ? 1.35 : 1) * (flower ? 0.66 : 1), { cell: 'broad', colour: flower ? (own ?? blossom[rand() < 0.5 ? 0 : 1]!) : colour, shade, round: v3(x, y, z) })
    }
  }
  return g.build()
}

function drawBroad(g: CanvasRenderingContext2D, s: number, rand: () => number) {
  for (let i = 0; i < 330; i++) {
    const [a, r] = [rand() * Math.PI * 2, Math.sqrt(rand()) * s * 0.42]
    const l = s * (0.042 + rand() * 0.032)
    const v = 125 + rand() * 125
    g.save()
    g.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r)
    g.rotate(a + (rand() - 0.5) * 1.5)
    g.fillStyle = `rgb(${v | 0},${(v * 1.02) | 0},${(v * 0.86) | 0})`
    g.beginPath()
    g.moveTo(-l, 0)
    g.quadraticCurveTo(-l * 0.1, -l * 0.62, l, 0)
    g.quadraticCurveTo(-l * 0.1, l * 0.62, -l, 0)
    g.fill()
    g.strokeStyle = 'rgba(70,80,50,0.35)'
    g.lineWidth = s / 300
    g.beginPath()
    g.moveTo(-l, 0)
    g.lineTo(l * 0.9, 0)
    g.stroke()
    g.restore()
  }
}

function drawFine(g: CanvasRenderingContext2D, s: number, rand: () => number) {
  for (let i = 0; i < 34; i++) {
    const [a, r] = [rand() * Math.PI * 2, rand() * s * 0.2]
    g.save()
    g.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r)
    g.rotate(a + (rand() - 0.5) * 0.9)
    const l = s * (0.17 + rand() * 0.1)
    const v = 160 + rand() * 90
    g.fillStyle = `rgb(${v | 0},${(v * 1.02) | 0},${(v * 0.84) | 0})`
    g.fillRect(0, -s / 420, l, s / 210)
    for (let k = 1; k < 11; k++)
      for (const e of [-1, 1]) {
        g.beginPath()
        g.ellipse((l * k) / 10.5, e * s * 0.017 * (1.3 - k / 16), s * 0.0095, s * 0.02, e * 0.55, 0, 7)
        g.fill()
      }
    g.restore()
  }
}

function drawFrond(g: CanvasRenderingContext2D, w: number, h: number, rand: () => number) {
  g.fillStyle = '#d8d6ac'
  g.fillRect(0, 0, w, h * 0.06)
  const n = 46
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const [x, l] = [t * w * 0.97, h * (0.82 + rand() * 0.14)]
    const v = 120 + rand() * 125
    g.fillStyle = `rgb(${(v * 0.94) | 0},${v | 0},${(v * 0.8) | 0})`
    const [sweep, wide] = [h * 0.34, (w / n) * 0.23]
    g.beginPath()
    g.moveTo(x - wide, h * 0.03)
    g.quadraticCurveTo(x + sweep * 0.25, l * 0.5, x + sweep, l)
    g.quadraticCurveTo(x + sweep * 0.45 + wide, l * 0.45, x + wide, h * 0.03)
    g.fill()
  }
}

export function leafSheet(lite: boolean): THREE.DataTexture {
  const n = lite ? 512 : 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  const rand = seeded(7)
  const inCell = (x: number, y: number, w: number, h: number, draw: () => void) => {
    g.save()
    g.beginPath()
    g.rect(x * n, y * n, w * n, h * n)
    g.clip()
    g.translate(x * n, y * n)
    draw()
    g.restore()
  }
  const real = photo('leaves')
  if (real) g.drawImage(real, 0, 0, n, n / 2)
  else {
    inCell(0, 0, 0.5, 0.5, () => drawBroad(g, n / 2, rand))
    inCell(0.5, 0, 0.5, 0.5, () => drawFine(g, n / 2, rand))
  }
  inCell(0, 0.5, 1, 0.25, () => drawFrond(g, n, n / 4, rand))
  inCell(0, 0.75, 0.5, 0.25, () => {
    g.fillStyle = '#d2cdc6'
    g.fillRect(0, 0, n / 2, n / 4)
    for (let i = 0; i < 260; i++) {
      g.fillStyle = i % 2 ? 'rgba(70,58,46,0.32)' : 'rgba(255,250,240,0.25)'
      g.fillRect(rand() * (n / 2), rand() * (n / 4) - n * 0.03, n / 260, n * (0.02 + rand() * 0.06))
    }
  })
  inCell(0.5, 0.75, 0.25, 0.25, () => {
    g.fillStyle = '#dedad2'
    g.fillRect(0, 0, n / 4, n / 4)
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(66,58,48,0.27)'
      g.fillRect(0, ((i + 0.5) * n) / 36, n / 4, n / 170)
      g.fillStyle = 'rgba(255,252,244,0.4)'
      g.fillRect(0, ((i + 0.5) * n) / 36 + n / 170, n / 4, n / 200)
    }
  })
  inCell(0.75, 0.75, 0.25, 0.25, () => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, n / 4, n / 4)
  })
  const { data } = g.getImageData(0, 0, n, n)
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3]! < 8) data.set([205, 210, 172, 0], i)
  const t = new THREE.DataTexture(new Uint8Array(data.buffer), n, n, THREE.RGBAFormat)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export function leafMaterial(map: THREE.Texture, lite: boolean): THREE.Material {
  const common = { map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42 }
  const m = lite ? new THREE.MeshLambertMaterial(common) : new THREE.MeshStandardMaterial({ ...common, roughness: 0.72, envMapIntensity: 0.6, alphaToCoverage: true })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace(
        '#include <lights_fragment_end>',
         `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 toSun = directionalLights[0].direction;
          float leafy = clamp((diffuseColor.g - diffuseColor.r) * 14.0, 0.0, 1.0);
          float through = leafy * (max(dot(-normal, toSun), 0.0) * 0.3 + pow(max(dot(normalize(vViewPosition), -toSun), 0.0), 3.0) * 0.55);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.15, 0.6) * directionalLights[0].color * through * 0.32;
        #endif`,
      )
  }
  m.customProgramCacheKey = () => 'leaves'
  return m
}
