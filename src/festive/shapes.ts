// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from '../three/textures'

type V3 = [number, number, number]
export const BULBS = ['#ffd9a0', '#ff4a3d', '#ffd9a0', '#52d273', '#ffd9a0', '#ffb52e']
const BAUBLES = ['#b3131f', '#d9a441', '#b3131f', '#e9dcc4', '#1f6b43']

export function twigTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d', { willReadFrequently: true })!
  const rand = seeded(11)
  const spray = (x: number, y: number, a: number, length: number) => {
    g.lineCap = 'round'
    g.strokeStyle = '#4b3a22'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.sin(a) * length, y - Math.cos(a) * length)
    g.stroke()
    for (let s = 2; s < length; s += 2.1)
      for (const side of [-1, 1]) {
        const [px, py] = [x + Math.sin(a) * s, y - Math.cos(a) * s]
        const turn = a + side * (0.75 + rand() * 0.3)
        const n = (17 + rand() * 7) * (1 - 0.45 * (s / length))
        const tone = 60 + rand() * 90
        g.strokeStyle = `rgb(${tone * 0.42},${tone},${tone * 0.5})`
        g.lineWidth = 3.6
        g.beginPath()
        g.moveTo(px, py)
        g.lineTo(px + Math.sin(turn) * n, py - Math.cos(turn) * n)
        g.stroke()
      }
  }
  for (const [y, a, l] of [[190, -0.75, 100], [180, 0.75, 100], [130, -0.62, 80], [122, 0.62, 80], [74, -0.5, 48], [70, 0.5, 48]] as const) spray(128, y, a, l)
  spray(128, 254, 0, 236)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

class Twigs {
  private position: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private color: number[] = []

  add(at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, long: number, wide: number, tone: number) {
    const side = new THREE.Vector3().crossVectors(dir, up).setLength(wide / 2)
    const tip = at.clone().addScaledVector(dir, long)
    const corners: [THREE.Vector3, number, number][] = [[at.clone().sub(side), 0, 0], [at.clone().add(side), 1, 0], [tip.clone().add(side), 1, 1], [tip.clone().sub(side), 0, 1]]
    const n = up.clone().addScaledVector(dir, 0.6).normalize()
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [p, u, v] = corners[i]!
      this.position.push(p.x, p.y, p.z)
      this.normal.push(n.x, n.y, n.z)
      this.uv.push(u, v)
      const shade = tone * (v ? 1.15 : 0.5)
      this.color.push(shade, shade, shade)
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    for (const [name, data, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['uv', this.uv, 2], ['color', this.color, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    return g
  }
}

export interface Dots {
  at: V3
  colour: string
}
export class Trimmings {
  readonly twigs = new Twigs()
  readonly lights: Dots[] = []
  readonly baubles: (Dots & { r: number })[] = []
  readonly stars: { at: V3; r: number; turn?: number }[] = []
  readonly stems: THREE.BufferGeometry[] = []
  plain = false
  private rand: () => number

  constructor(seed: number) {
    this.rand = seeded(seed)
  }

  tree(x: number, y: number, z: number, r: number, h: number, { density = 1, basket = true, bulbs = 70 } = {}) {
    const { rand } = this
    const foot = basket ? h * 0.13 : h * 0.07
    const crown = h - foot
    const stem = new THREE.CylinderGeometry(r * 0.03, r * 0.08, h * 0.95, 7).translate(x, y + h * 0.475, z)
    const heart = new THREE.ConeGeometry(r * 0.52, crown * 0.86, 9, 1, true).translate(x, y + foot + crown * 0.45, z)
    this.stems.push(tinted(stem, '#4a3622'), tinted(heart, '#16351f'))
    if (basket) this.stems.push(tinted(new THREE.CylinderGeometry(r * 0.46, r * 0.38, foot * 1.05, 14, 1).translate(x, y + foot * 0.525, z), '#9a7448'))
    const tiers = Math.round(24 * Math.sqrt(density))
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1)
      const reach = r * (1 - t * 0.93) * [1, 0.84, 0.94][i % 3]!
      const n = Math.max(5, Math.round((7 + 19 * (1 - t)) * Math.sqrt(density)))
      for (let k = 0; k < n; k++) {
        const a = ((k + rand() * 0.6 + i * 0.37) / n) * Math.PI * 2
        const droop = -0.5 + rand() * 0.6 + t * t * 1.2
        const dir = new THREE.Vector3(Math.cos(a), droop, Math.sin(a)).normalize()
        const up = new THREE.Vector3(-Math.cos(a) * droop, 1, -Math.sin(a) * droop).normalize()
        const long = (reach * 0.62 + r * 0.1) * (0.85 + rand() * 0.3)
        const start = new THREE.Vector3(x + Math.cos(a) * reach * 0.36, y + foot + crown * (0.03 + t * 0.9), z + Math.sin(a) * reach * 0.36)
        this.twigs.add(start, dir, up, long, Math.max(long * 0.85, (r * 0.42) / Math.sqrt(density)), 0.75 + rand() * 0.45)
      }
    }
    const count = Math.round(bulbs)
    for (let i = 0; i < count; i++) {
      const t = Math.sqrt((i + 0.5) / count)
      const [level, a] = [1 - t, i * 2.399963]
      const reach = r * (1 - level * 0.93) * 0.9
      const at: V3 = [x + Math.cos(a) * reach, y + foot + crown * (0.01 + level * 0.88), z + Math.sin(a) * reach]
      if (i % 3 === 2) this.baubles.push({ at: [at[0], at[1] - r * 0.05, at[2]], colour: BAUBLES[(i / 3) % BAUBLES.length | 0]!, r: r * (density > 1 ? 0.05 : 0.075) * (0.8 + rand() * 0.4) })
      else this.lights.push({ at, colour: '#ffd08a' })
    }
    this.stars.push({ at: [x, y + h + r * 0.1, z], r: r * 0.2 })
  }

  garland(from: V3, to: V3, sag: number, thick: number, out: { x: number; z: number }, baubles: boolean, lights = true) {
    const { rand } = this
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
    const along = b.clone().sub(a)
    const length = along.length()
    along.normalize()
    const point = (t: number) => a.clone().lerp(b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))
    const n = Math.round((length / thick) * 3.4)
    for (let i = 0; i < n; i++) {
      const at = point((i + rand() * 0.5) / n)
      const turn = (i % 5) * 0.72 - 1.1
      const face = new THREE.Vector3(out.x * Math.cos(turn), Math.sin(turn) + 0.15, out.z * Math.cos(turn)).normalize()
      const dir = along.clone().multiplyScalar(i % 2 ? 1 : -1).addScaledVector(face, 0.75).normalize()
      this.twigs.add(at, dir, new THREE.Vector3().crossVectors(dir, new THREE.Vector3().crossVectors(face, dir)).normalize(), thick * 2, thick * 1.7, 0.8 + rand() * 0.4)
    }
    const m = Math.max(4, Math.round(length / Math.max(0.11, thick * 0.8)))
    for (let i = 0; i < m; i++) {
      const at = point((i + 0.5) / m)
      const p: V3 = [at.x + out.x * thick, at.y + (i % 2 ? 0.35 : -0.35) * thick, at.z + out.z * thick]
      if (baubles && i % (thick > 0.1 ? 2 : 4) === 1) this.baubles.push({ at: p, colour: BAUBLES[i % BAUBLES.length]!, r: thick * (0.36 + (i % 3) * 0.07) })
      else if (lights) this.lights.push({ at: p, colour: '#ffd08a' })
    }
  }

  bow([x, y, z]: V3, s: number, out: { x: number; z: number }) {
    this.stems.push(bowShape(s, Math.atan2(out.x, out.z), this.plain).clone().translate(x, y, z))
  }

  soldier([x, y, z]: V3, s: number, out: { x: number; z: number }) {
    const yaw = Math.atan2(out.x, out.z)
    const put = (g: THREE.BufferGeometry, colour: string) => this.stems.push(tinted(g.scale(s, s, s).rotateY(yaw).translate(x, y, z), colour))
    const tube = (top: number, foot: number, h: number, px: number, py: number, pz: number, colour: string) => put(new THREE.CylinderGeometry(top, foot, h, 12).translate(px, py, pz), colour)
    put(new THREE.BoxGeometry(0.56, 0.12, 0.42).translate(0, 0.06, 0), '#1d1d20')
    for (const k of [-1, 1]) {
      tube(0.085, 0.085, 0.24, k * 0.11, 0.24, 0, '#1d1d20')
      tube(0.08, 0.08, 0.34, k * 0.11, 0.52, 0, '#efe9dc')
      tube(0.055, 0.05, 0.42, k * 0.27, 0.9, 0, '#a3161f')
      tube(0.09, 0.05, 0.05, k * 0.25, 1.12, 0, '#d8a94c')
      put(new THREE.SphereGeometry(0.055, 10, 8).translate(k * 0.27, 0.66, 0), '#e2b08c')
      put(new THREE.SphereGeometry(0.018, 8, 6).translate(k * 0.05, 1.3, 0.122), '#16161a')
    }
    tube(0.18, 0.2, 0.46, 0, 0.9, 0, '#a3161f')
    tube(0.205, 0.205, 0.06, 0, 0.72, 0, '#d8a94c')
    for (const h of [0.84, 0.94, 1.04]) put(new THREE.SphereGeometry(0.024, 8, 6).translate(0, h, 0.19), '#d8a94c')
    tube(0.13, 0.12, 0.24, 0, 1.25, 0, '#e2b08c')
    put(new THREE.BoxGeometry(0.15, 0.1, 0.05).translate(0, 1.17, 0.11), '#f3efe6')
    put(new THREE.BoxGeometry(0.14, 0.03, 0.04).translate(0, 1.235, 0.125), '#f3efe6')
    tube(0.17, 0.14, 0.3, 0, 1.52, 0, '#1d1d20')
    tube(0.175, 0.175, 0.035, 0, 1.39, 0, '#d8a94c')
    put(new THREE.SphereGeometry(0.045, 10, 8).translate(0, 1.55, 0.15), '#d8a94c')
  }

  cord([x, y, z]: V3, drop: number) {
    this.stems.push(tinted(new THREE.CylinderGeometry(0.0025, 0.0025, drop, 4).translate(x, y - drop / 2, z), '#c9a45c'))
  }

  planter([x, y, z]: V3) {
    const { rand } = this
    this.stems.push(tinted(new THREE.CylinderGeometry(0.15, 0.1, 0.17, 16).translate(x, y, z), '#ece6da'))
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094
      const [dx, dz] = [Math.cos(a) * 0.14, Math.sin(a) * 0.14]
      const cord = new THREE.CylinderGeometry(0.003, 0.003, Math.hypot(0.14, 0.62), 4)
      this.stems.push(tinted(cord.rotateZ(Math.atan2(0.14, 0.62)).rotateY(-a).translate(x + dx / 2, y + 0.39, z + dz / 2), '#8a7446'))
    }
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4
      const long = 0.1 + rand() * 0.34
      const [cx, cz] = [Math.cos(a), Math.sin(a)]
      for (let d = 0; d < long; d += 0.09) {
        const at = new THREE.Vector3(x + cx * (0.12 + d * 0.22), y + 0.1 - d * 1.1, z + cz * (0.12 + d * 0.22))
        this.twigs.add(at, new THREE.Vector3(cx * 0.5, -1, cz * 0.5).normalize(), new THREE.Vector3(cx, 0.3, cz).normalize(), 0.12, 0.1, 1.25)
      }
      if (i % 2) this.lights.push({ at: [x + cx * (0.15 + long * 0.22), y + 0.08 - long * 0.9, z + cz * (0.15 + long * 0.22)], colour: '#ffd08a' })
    }
  }

  poinsettia([x, y, z]: V3, s: number) {
    const { rand } = this
    this.stems.push(tinted(new THREE.CylinderGeometry(s * 0.3, s * 0.21, s * 0.42, 14).translate(x, y + s * 0.21, z), '#ece6da'))
    this.stems.push(tinted(new THREE.SphereGeometry(s * 0.3, 10, 6).scale(1, 0.6, 1).translate(x, y + s * 0.5, z), '#1f4a27'))
    const petal = (px: number, py: number, pz: number, a: number, tilt: number, long: number, colour: string) => {
      const g = new THREE.BufferGeometry()
      const w = long * 0.24
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, long * 0.5, 0.012, w, long, 0, 0, 0, 0, 0, long, 0, 0, long * 0.5, 0.012, -w], 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2))
      g.rotateZ(tilt).rotateY(a)
      g.computeVertexNormals()
      this.stems.push(tinted(g.translate(px, py, pz), colour))
    }
    for (let i = 0; i < 9; i++) {
      const [a, r] = [i * 2.4, s * 0.31 * Math.sqrt(i / 8)]
      const [px, py, pz] = [x + Math.cos(a) * r, y + s * (0.76 - 0.14 * (i / 8)), z + Math.sin(a) * r]
      for (let k = 0; k < 7; k++) petal(px, py, pz, (k / 7) * Math.PI * 2 + i, 0.22, s * 0.21, k % 2 ? '#c3121e' : '#a50d18')
      for (let k = 0; k < 4; k++) petal(px, py - s * 0.05, pz, k * 1.6 + i * 0.7, -0.15 + rand() * 0.2, s * 0.24, '#2b6b35')
      this.baubles.push({ at: [px, py + s * 0.012, pz], colour: '#e0b341', r: s * 0.02 })
    }
  }

  wreath([x, y, z]: V3, r: number, out: { x: number; z: number }, thick = 0.055) {
    const side = { x: out.z, z: -out.x }
    const on = (a: number): V3 => [x + side.x * Math.cos(a) * r, y + Math.sin(a) * r, z + side.z * Math.cos(a) * r]
    for (let i = 0; i < 8; i++) this.garland(on((i / 8) * Math.PI * 2), on(((i + 1) / 8) * Math.PI * 2), 0, thick, out, thick > 0.1 || i % 2 === 0)
    this.bow([x + out.x * thick, y + r * 0.95, z + out.z * thick], r * 0.95, out)
  }

  thread([x, y, z]: V3, drop: number, step = 0.11) {
    for (let d = 0; d < drop; d += step) this.lights.push({ at: [x, y - d, z], colour: '#ffdca6' })
  }
}

function tinted(g: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g
  if (out !== g) g.dispose()
  const c = new THREE.Color(colour)
  const all = new Float32Array(out.getAttribute('position').count * 3)
  for (let i = 0; i < all.length; i += 3) { all[i] = c.r; all[i + 1] = c.g; all[i + 2] = c.b }
  out.setAttribute('color', new THREE.BufferAttribute(all, 3))
  return out
}

const balls = new Map<string, THREE.BufferGeometry>()
function ball(a: number, b: number): THREE.BufferGeometry {
  const old = balls.get(`${a}/${b}`)
  if (old) return old
  const round = new THREE.SphereGeometry(1, a, b)
  const made = round.toNonIndexed()
  round.dispose()
  balls.set(`${a}/${b}`, made)
  return made
}

const bows = new Map<string, THREE.BufferGeometry>()
function bowShape(s: number, yaw: number, plain: boolean): THREE.BufferGeometry {
  const key = [s, yaw, plain].join()
  const old = bows.get(key)
  if (old) return old
  const parts: THREE.BufferGeometry[] = []
  const put = (g: THREE.BufferGeometry, colour = '#b0121d') => parts.push(tinted(g.rotateY(yaw), colour))
  const [a, b] = plain ? [5, 3] : [12, 8]
  for (const k of [-1, 1]) {
    put(ball(a, b).clone().scale(s * 0.27, s * 0.15, s * 0.1).rotateZ(k * 0.4).translate(k * s * 0.26, s * 0.09, s * 0.04))
    if (!plain) put(ball(a, b).clone().scale(s * 0.15, s * 0.065, s * 0.1).rotateZ(k * 0.4).translate(k * s * 0.29, s * 0.1, s * 0.055), '#6f0a12')
    put(new THREE.BoxGeometry(s * 0.17, s * 0.78, s * 0.03).rotateZ(k * 0.24).translate(k * s * 0.15, -s * 0.4, s * 0.02), k > 0 ? '#a01019' : '#b0121d')
  }
  put(ball(a, b).clone().scale(s * 0.1, s * 0.1, s * 0.1).translate(0, 0, s * 0.09), '#c21a26')
  const made = merged(parts)!
  bows.set(key, made)
  return made
}

function baublesOf(list: Trimmings['baubles'], a: number, b: number): THREE.BufferGeometry {
  const one = ball(a, b)
  const [p, n, t] = ['position', 'normal', 'uv'].map((k) => one.getAttribute(k)!.array as Float32Array) as [Float32Array, Float32Array, Float32Array]
  const [position, normal, color, uv] = [p, p, p, t].map((x) => new Float32Array(x.length * list.length)) as [Float32Array, Float32Array, Float32Array, Float32Array]
  const c = new THREE.Color()
  list.forEach(({ at, colour, r }, k) => {
    c.set(colour)
    const from = k * p.length
    for (let i = 0; i < p.length; i += 3) {
      const j = from + i
      position[j] = p[i]! * r + at[0]; position[j + 1] = p[i + 1]! * r + at[1]; position[j + 2] = p[i + 2]! * r + at[2]
      color[j] = c.r; color[j + 1] = c.g; color[j + 2] = c.b
    }
    normal.set(n, from)
    uv.set(t, k * t.length)
  })
  const g = new THREE.BufferGeometry()
  for (const [name, array, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]] as const) g.setAttribute(name, new THREE.BufferAttribute(array, size))
  return g
}

function merged(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null
  const g = mergeGeometries(list)
  for (const one of list) one.dispose()
  return g
}

export function solidsOf({ stems, baubles, plain }: Trimmings, lite: boolean): THREE.BufferGeometry | null {
  const [a, b] = plain ? [6, 3] : lite ? [7, 5] : [14, 10]
  return merged(baubles.length ? [...stems, baublesOf(baubles, a, b)] : [...stems])
}

export function starsOf(stars: { at: V3; r: number; turn?: number }[]): THREE.BufferGeometry | null {
  return merged(stars.map(({ at, r, turn = 0 }) => {
    const p: number[] = []
    const rim = (i: number) => {
      const [a, k] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.42 : 1]
      return [Math.cos(a) * r * k, Math.sin(a) * r * k, 0]
    }
    for (let i = 0; i < 10; i++) for (const s of [1, -1]) p.push(...(s > 0 ? [...rim(i), ...rim(i + 1)] : [...rim(i + 1), ...rim(i)]), 0, 0, s * r * 0.25)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.computeVertexNormals()
    return g.rotateY(turn).translate(...at)
  }))
}

export function dotsGeometry(lights: Dots[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const c = new THREE.Color()
  g.setAttribute('position', new THREE.Float32BufferAttribute(lights.flatMap((l) => l.at), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(lights.flatMap((l) => c.set(l.colour).toArray()), 3))
  return g
}

export function haloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d', { willReadFrequently: true })!
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [at, a] of [[0, 1], [0.16, 1], [0.26, 0.5], [0.5, 0.16], [1, 0]] as const) r.addColorStop(at, `rgba(255,255,255,${a})`)
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
