// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Rect } from '../lib/geometry'
import { TILE_TOP, fillRects, type Material, type Part } from '../lib/interior'

const COLOURS: Partial<Record<Material, string>> = {
  wall: '#f4efe5', cap: '#f3eee4', slab: '#cfc9bd', ceiling: '#fbf9f4', cove: '#eadfce', plate: '#f6f5f1', fan: '#4a3327',
  frame: '#33251f', curtain: '#a98662', railing: '#26282b',
  wood: '#a87b54', oak: '#d6a26c', bronze: '#6e5a45', darkWood: '#523727', cupboard: '#e4dccd', kitchenAccent: '#a4552f', granite: '#1c1d20', metal: '#b4b7ba', steel: '#d4d7d9',
  black: '#1b1c1f', screen: '#0c0e12', ceramic: '#fafaf8', tray: '#cfd2d0',
  sofa: '#d9cdb9', sofaLight: '#e8dfce', cushion: '#e2d6c1', accent: '#c07a3c',
  berry: '#a3161f', knitCream: '#efe6d4', knitSage: '#8d9a78', knitClay: '#b9795a', gold: '#d8a94c', jute: '#c9ab7c', velvet: '#dccdb6',
  teal: '#2b5a5c', rust: '#a9502f', sage: '#66785a', mustard: '#c9963f', printRust: '#bf7050', printSage: '#93a180', printTeal: '#4d7c7c',
  paperSand: '#ddcba9', paperSage: '#a5b094', paperClay: '#cda283', paperTeal: '#35523f',
  linen: '#f7f3ec', bedspread: '#6f8798', throw: '#b98a62', towel: '#7f9ea0', pot: '#d9cbb8', soil: '#4a382b', leaf: '#2c5f35', leafLight: '#5f9a48',
  book: '#50677a', fruit: '#93ab4c',
}

export type Bucket =
  | 'wall' | 'plain' | 'gloss' | 'metal' | 'glass' | 'glow' | 'mirror' | 'fabric' | 'grain'
  | 'marble' | 'plank' | 'wallTile' | 'splash' | 'door' | 'art' | 'rug' | 'print' | 'paper' | 'tv' | 'knit' | 'tartan'

const OF: Partial<Record<Material, Bucket>> = {
  wall: 'wall', ceiling: 'wall', cove: 'wall',
  wood: 'grain', darkWood: 'grain', oak: 'grain',
  metal: 'metal', steel: 'metal', bronze: 'metal',
  granite: 'gloss', ceramic: 'gloss', cupboard: 'gloss', kitchenAccent: 'gloss', screen: 'gloss', plate: 'gloss', tray: 'gloss', pot: 'gloss', fan: 'gloss', frame: 'gloss',
  sofa: 'fabric', sofaLight: 'fabric', cushion: 'fabric', accent: 'fabric', linen: 'fabric', bedspread: 'fabric', throw: 'fabric', towel: 'fabric', curtain: 'fabric',
  glass: 'glass', glow: 'glow', mirror: 'mirror', marble: 'marble', plank: 'plank', wallTile: 'wallTile', splash: 'splash', door: 'door', art: 'art', rug: 'rug', tv: 'tv',
  tartan: 'tartan', berry: 'fabric', knitCream: 'knit', knitSage: 'knit', knitClay: 'knit', gold: 'metal', jute: 'knit', velvet: 'fabric',
  teal: 'fabric', rust: 'fabric', sage: 'fabric', mustard: 'fabric', printRust: 'print', printSage: 'print', printTeal: 'print',
  paperSand: 'paper', paperSage: 'paper', paperClay: 'paper', paperTeal: 'paper',
}
const DULL = new Set<Bucket>(['wall', 'gloss', 'metal'])

function bucketOf(m: Material, lite: boolean): Bucket {
  const b = OF[m] ?? 'plain'
  return lite && DULL.has(b) ? 'plain' : b
}

class Builder {
  count = 0
  position = new Float32Array(3 * 512)
  normal = new Float32Array(3 * 512)
  color = new Float32Array(3 * 512)
  uv = new Float32Array(2 * 512)

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: THREE.Color, shade: number) {
    const k = this.count++ * 2
    const i = this.count * 3 - 3
    if (k >= this.uv.length) this.grow()
    const { position, normal, color, uv } = this
    position[i] = x
    position[i + 1] = y
    position[i + 2] = z
    normal[i] = nx
    normal[i + 1] = ny
    normal[i + 2] = nz
    color[i] = c.r * shade
    color[i + 1] = c.g * shade
    color[i + 2] = c.b * shade
    uv[k] = u
    uv[k + 1] = v
  }

  grow() {
    for (const name of ['position', 'normal', 'color', 'uv'] as const) {
      const bigger = new Float32Array(this[name].length * 2)
      bigger.set(this[name])
      this[name] = bigger
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    for (const name of ['position', 'normal', 'uv', 'color'] as const) {
      const size = name === 'uv' ? 2 : 3
      g.setAttribute(name, new THREE.BufferAttribute(this[name].slice(0, this.count * size), size))
    }
    g.computeBoundingSphere()
    return g
  }
}

const FACES: [number, number, number][][] = [
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
]
type Size = [number, number, number]

function patternAt(p: THREE.Vector3, n: THREE.Vector3, size: Size, grain: boolean): [number, number] {
  const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]
  if (x > y && x > z) return grain && size[2] > size[1] ? [p.y, p.z] : [p.z, p.y]
  if (y > z) return grain && size[0] > size[2] ? [p.z, p.x] : [p.x, p.z]
  return grain && size[0] > size[1] ? [p.y, p.x] : [p.x, p.y]
}

const FIT = [[0, 0], [1, 0], [1, 1], [0, 1]] as const
const WHOLE = new Set<Material>(['door', 'art', 'tv'])
const isGrain = (m: Material) => m === 'wood' || m === 'darkWood' || m === 'oak'

function addBox(b: Builder, p: Part, colour: THREE.Color) {
  const cx = p.x + p.w / 2
  const cz = p.z + p.d / 2
  const cos = Math.cos(p.yaw ?? 0)
  const sin = Math.sin(p.yaw ?? 0)
  const corner = ([i, j, k]: [number, number, number]) => {
    const narrow = j ? (p.taper ?? 1) : 1
    const x = (i - 0.5) * p.w * narrow + (j ? (p.lean?.x ?? 0) : 0)
    const z = (k - 0.5) * p.d * narrow + (j ? (p.lean?.z ?? 0) : 0)
    return new THREE.Vector3(cx + x * cos + z * sin, j ? p.y1 : p.y0, cz - x * sin + z * cos)
  }
  const fit = WHOLE.has(p.mat)
  const grain = isGrain(p.mat)
  const size: Size = [p.w, p.y1 - p.y0, p.d]
  const broad = p.w < p.d ? [0, 1] : [4, 5]
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  FACES.forEach((face, f) => {
    const v = face.map(corner)
    const n = new THREE.Vector3().crossVectors(e1.subVectors(v[1]!, v[0]!), e2.subVectors(v[2]!, v[0]!)).normalize()
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const c = v[i]!
      const [fu, fv] = FIT[i]!
      const [u, w] = fit
        ? [((broad.includes(f) ? 0.004 + fu * 0.992 : 0.004) + (p.tile ?? 0)) / (p.mat === 'art' ? 3 : 1), fv]
        : grain ? patternAt(c, n, size, true) : f < 2 ? [c.z, c.y] : f < 4 ? [c.x, c.z] : [c.x, c.y]
      b.vertex(c.x, c.y, c.z, n.x, n.y, n.z, u, w, colour, 1)
    }
  })
}

const JOIN = 0.0015

function addWall(b: Builder, p: Part, walls: Part[], colour: THREE.Color) {
  const e = 1e-4
  const quad = (at: (s: number, t: number) => [number, number, number], normal: [number, number, number], r: Rect) => {
    const [s0, s1, t0, t1] = [r.minX - JOIN, r.maxX + JOIN, r.minZ - JOIN, r.maxZ + JOIN]
    const v = [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)].map((c) => new THREE.Vector3(...c))
    const n = new THREE.Vector3(...normal)
    const turned = new THREE.Vector3().crossVectors(v[1]!.clone().sub(v[0]!), v[2]!.clone().sub(v[0]!)).dot(n) < 0
    for (const i of turned ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const c = v[i]!
      const [u, w] = patternAt(c, n, [p.w, p.y1 - p.y0, p.d], false)
      b.vertex(c.x, c.y, c.z, n.x, n.y, n.z, u, w, colour, 1)
    }
  }
  for (const side of [-1, 1] as const) {
    const x = side < 0 ? p.x : p.x + p.w
    const z = side < 0 ? p.z : p.z + p.d
    const touchX = walls.filter((q) => q !== p && q.x < x + side * e && q.x + q.w > x + side * e)
    const touchZ = walls.filter((q) => q !== p && q.z < z + side * e && q.z + q.d > z + side * e)
    for (const r of fillRects([{ minX: p.z, maxX: p.z + p.d, minZ: p.y0, maxZ: p.y1 }], touchX.map((q) => ({ minX: q.z, maxX: q.z + q.d, minZ: q.y0, maxZ: q.y1 }))))
      quad((s, t) => [x, t, s], [side, 0, 0], r)
    for (const r of fillRects([{ minX: p.x, maxX: p.x + p.w, minZ: p.y0, maxZ: p.y1 }], touchZ.map((q) => ({ minX: q.x, maxX: q.x + q.w, minZ: q.y0, maxZ: q.y1 }))))
      quad((s, t) => [s, t, z], [0, 0, side], r)
    quad((s, t) => [s, side < 0 ? p.y0 : p.y1, t], [0, side, 0], { minX: p.x, maxX: p.x + p.w, minZ: p.z, maxZ: p.z + p.d })
  }
}

interface Shape {
  position: Float64Array | Float32Array
  normal: Float64Array | Float32Array
  shade: Float64Array
}
const lens = (v: number) => Math.sqrt(Math.max(0, 1 - v * v * v * v))

function surface(cols: number, rows: number, at: (u: number, v: number) => [number, number, number], shade: (u: number, v: number) => number = () => 1): Shape {
  const wide = cols + 1
  const points = wide * (rows + 1)
  const place = new Float32Array(points * 3)
  const facing = new Float32Array(points * 3)
  const light = new Float64Array(points)
  for (let j = 0, k = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++, k++) {
      const spot = at(i / cols, j / rows)
      place[k * 3] = spot[0]
      place[k * 3 + 1] = spot[1]
      place[k * 3 + 2] = spot[2]
      light[k] = shade(i / cols, j / rows)
    }
  const index = new Uint32Array(cols * rows * 6)
  for (let j = 0, k = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * wide + i
      index[k++] = a
      index[k++] = a + 1
      index[k++] = a + wide + 1
      index[k++] = a
      index[k++] = a + wide + 1
      index[k++] = a + wide
    }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]! * 3
    const b = index[i + 1]! * 3
    const c = index[i + 2]! * 3
    const px = place[c]! - place[b]!
    const py = place[c + 1]! - place[b + 1]!
    const pz = place[c + 2]! - place[b + 2]!
    const qx = place[a]! - place[b]!
    const qy = place[a + 1]! - place[b + 1]!
    const qz = place[a + 2]! - place[b + 2]!
    for (let corner = 0; corner < 3; corner++) {
      const k = corner === 0 ? a : corner === 1 ? b : c
      facing[k]! += py * qz - pz * qy
      facing[k + 1]! += pz * qx - px * qz
      facing[k + 2]! += px * qy - py * qx
    }
  }
  for (let k = 0; k < facing.length; k += 3) {
    const n = Math.sqrt(facing[k]! ** 2 + facing[k + 1]! ** 2 + facing[k + 2]! ** 2) || 1
    facing[k]! /= n
    facing[k + 1]! /= n
    facing[k + 2]! /= n
  }
  const out: Shape = { position: new Float32Array(index.length * 3), normal: new Float32Array(index.length * 3), shade: new Float64Array(index.length) }
  for (let i = 0; i < index.length; i++) {
    const from = index[i]!
    for (let k = 0; k < 3; k++) {
      out.position[i * 3 + k] = place[from * 3 + k]!
      out.normal[i * 3 + k] = facing[from * 3 + k]!
    }
    out.shade[i] = light[from]!
  }
  return out
}

function behind(s: Shape, shade: (front: number) => number = (v) => v): Shape {
  const out: Shape = { position: new Float32Array(s.position.length), normal: new Float32Array(s.normal.length), shade: new Float64Array(s.shade.length) }
  for (let i = 0; i < s.shade.length; i++) {
    const from = i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1
    for (let k = 0; k < 3; k++) {
      out.position[i * 3 + k] = s.position[from * 3 + k]!
      out.normal[i * 3 + k] = -s.normal[from * 3 + k]!
    }
    out.shade[i] = shade(s.shade[from]!)
  }
  return out
}

const solids = new Map<string, { position: THREE.TypedArray; normal: THREE.TypedArray }>()
function solid(key: string, make: () => THREE.BufferGeometry) {
  let s = solids.get(key)
  if (!s) {
    const g = make()
    const flat = g.index ? g.toNonIndexed() : g
    solids.set(key, (s = { position: flat.getAttribute('position').array, normal: flat.getAttribute('normal').array }))
  }
  return s
}

function shapeOf(p: Part, lite: boolean): Shape[] {
  const [w, h, d] = [p.w, p.y1 - p.y0, p.d]
  const lean = p.lean ?? { x: 0, z: 0 }
  const bend = (y: number, x: number, z: number): [number, number, number] => {
    const t = y / h + 0.5
    return [x + lean.x * t, y, z + lean.z * t]
  }
  switch (p.shape) {
    case 'pillow': {
      const n = lite ? 6 : 10
      const flat = h <= d && h <= w
      const alongX = !flat && d <= w
      const half = (sign: number) =>
        surface(n, n, (u, v) => {
          const [a, b] = [u * 2 - 1, v * 2 - 1]
          const thick = sign * lens(a) * lens(b) * 0.5
          const [aa, bb] = [(a * (1 - 0.07 * (1 - b * b))) / 2, (b * (1 - 0.07 * (1 - a * a))) / 2]
          return flat ? [aa * w, thick * h, -bb * d * sign] : alongX ? bend(bb * h, aa * w * sign, thick * d) : bend(bb * h, thick * w, -aa * d * sign)
        }, (u, v) => 0.82 + 0.18 * lens(u * 2 - 1) * lens(v * 2 - 1))
      return [half(1), half(-1)]
    }
    case 'drape': {
      const rumple = p.rumple ?? 0
      const n = rumple > 0.01 ? (lite ? 24 : 52) : lite ? 12 : 26
      const fold = (gx: number, gz: number) => {
        const [long, short] = w > d ? [gx, gz] : [gz, gx]
        const t = short * 27 + Math.sin(long * 4.1) * 1.1 + Math.sin(long * 9.7 + short * 6) * 0.35
        return Math.pow(0.5 + 0.5 * Math.sin(t), 1.6) * (0.55 + 0.45 * Math.sin(short * 7.3 + long * 1.9))
      }
      const r = Math.min(0.055, w / 4, d / 4, h / 2)
      const side = (t: number, size: number): [number, number] => {
        const flat = size / 2 - r
        const s = Math.abs(t) * (flat + (Math.PI / 2) * r + h - r)
        const sign = Math.sign(t)
        if (s <= flat) return [sign * s, 0]
        const a = (s - flat) / r
        if (a < Math.PI / 2) return [sign * (flat + Math.sin(a) * r), r * (1 - Math.cos(a))]
        return [(sign * size) / 2, r + (s - flat - (Math.PI / 2) * r)]
      }
      return [surface(n, n, (u, v) => {
        const [x, dx] = side(u * 2 - 1, w)
        const [z, dz] = side(1 - v * 2, d)
        const drop = Math.max(dx, dz)
        const [gx, gz] = [p.x + x, p.z + z]
        const wave = (Math.max(0, drop - r) / h) * 0.011 * (1 + Math.sin((dx > dz ? gz : gx) * 26))
        const crease = drop < r ? 0.004 * (Math.sin(gx * 9 + gz * 5) + Math.sin(gz * 13 - gx * 4)) : 0
        return [x + (dx > dz ? Math.sign(x) * wave : 0), h / 2 - drop + crease + rumple * fold(gx, gz), z + (dz >= dx ? Math.sign(z) * wave : 0)]
      }, (u, v) => {
        const valley = rumple > 0.01 ? 0.6 + 0.48 * Math.min(1, Math.max(0, fold(p.x + side(u * 2 - 1, w)[0], p.z + side(1 - v * 2, d)[0]))) : 1
        return valley * (1 - 0.9 * Math.max(0, Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)) - 0.8))
      })]
    }
    case 'tufted': {
      const front = p.front ?? { x: 0, z: 1 }
      const alongX = front.x === 0
      const sign = alongX ? front.z : front.x
      const [long, deep] = alongX ? [w, d] : [d, w]
      const [px, py] = [long / Math.max(3, Math.round(long / 0.27)), h / 4]
      const top = (s: number) => {
        const t = Math.abs(s) / (long / 2)
        return h * (t < 0.72 ? 0.9 + 0.1 * Math.cos((t / 0.72) * Math.PI * 0.5) : 0.9 - 0.12 * ((t - 0.72) / 0.28) ** 2)
      }
      const board = surface(lite ? 40 : 70, lite ? 16 : 28, (u, v) => {
        const s = (u - 0.5) * long
        const y = v * top(s)
        const [a, b] = [s / px + y / py, s / px - y / py]
        const puff = Math.pow(Math.abs(Math.sin((Math.PI * a) / 2) * Math.sin((Math.PI * b) / 2)), 0.42)
        const edge = Math.min(1, Math.min(u, 1 - u, 1 - v) * 14)
        const out = deep * (-0.5 + 0.42 * Math.sqrt(edge) + 0.5 * puff * Math.sqrt(edge))
        return alongX ? [s * sign, y - h / 2, out * sign] : [out * sign, y - h / 2, -s * sign]
      }, (u, v) => {
        const s = (u - 0.5) * long
        const y = v * top(s)
        return 0.62 + 0.4 * Math.pow(Math.abs(Math.sin((Math.PI * (s / px + y / py)) / 2) * Math.sin((Math.PI * (s / px - y / py)) / 2)), 0.3)
      })
      return [board, behind(board)]
    }
    case 'folds': {
      const alongX = w >= d
      const [long, deep] = alongX ? [w, d] : [d, w]
      const count = Math.max(3, Math.round(long / 0.075))
      const wave = (u: number) => Math.sin(u * count * Math.PI * 2)
      const front = surface(count * (lite ? 4 : 8), 4, (u, v) => {
        const s = (u - 0.5) * long * (0.94 + 0.06 * (1 - v))
        const out = wave(u) * deep * (0.36 + 0.1 * (1 - v)) + 0.006 * Math.sin(u * 40 + v * 5) * (1 - v)
        return alongX ? [s, (v - 0.5) * h, out] : [out, (v - 0.5) * h, -s]
      }, (u) => 0.8 + 0.2 * wave(u))
      return [front, behind(front, (v) => 1.6 - v)]
    }
    case 'blade': {
      const front = surface(2, lite ? 3 : 5, (u, v) => {
        const wide = Math.sin(Math.PI * (0.12 + v * 0.88)) * (u - 0.5) * w * 1.5
        return [wide, (v - 0.5 * v * v * Math.min(1, Math.hypot(lean.x, lean.z) / h)) * h - h / 2, lean.z * v * v + Math.abs(u - 0.5) * w * 0.5]
      }, (_, v) => 0.62 + 0.38 * v)
      return [front, behind(front)]
    }
    default: {
      const radius = p.radius ?? 0.02
      const steps = lite || radius < 0.02 ? 1 : radius > 0.045 ? 4 : 2
      const { position: pos, normal: nor } =
        p.shape === 'cylinder' ? solid(`cylinder ${p.taper ?? 1} ${p.w < 0.08 ? 10 : lite ? 16 : 28}`, () => new THREE.CylinderGeometry(0.5 * (p.taper ?? 1), 0.5, 1, p.w < 0.08 ? 10 : lite ? 16 : 28))
        : p.shape === 'ball' ? solid('ball', () => new THREE.SphereGeometry(0.5, 14, 10))
        : solid(`soft ${w} ${h} ${d} ${steps} ${radius}`, () => new RoundedBoxGeometry(w, h, d, steps, radius))
      const soft = p.shape === 'soft'
      const [sx, sy, sz]: Size = soft ? [1, 1, 1] : [w, h, d]
      const out: Shape = { position: new Float64Array(pos.length), normal: new Float64Array(pos.length), shade: new Float64Array(pos.length / 3) }
      for (let i = 0; i < pos.length; i += 3) {
        const y = pos[i + 1]! * sy
        const t = y / h + 0.5
        out.position[i] = pos[i]! * sx + lean.x * t
        out.position[i + 1] = y
        out.position[i + 2] = pos[i + 2]! * sz + lean.z * t
        const nx = nor[i]! / sx
        const ny = nor[i + 1]! / sy
        const nz = nor[i + 2]! / sz
        const n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
        out.normal[i] = nx / n
        out.normal[i + 1] = ny / n
        out.normal[i + 2] = nz / n
        out.shade[i / 3] = soft ? 0.88 + 0.12 * Math.min(1, (y / h + 0.5) * 2) : 1
      }
      return [out]
    }
  }
}

function addShape(b: Builder, p: Part, colour: THREE.Color, lite: boolean) {
  const [cx, cy, cz] = [p.x + p.w / 2, (p.y0 + p.y1) / 2, p.z + p.d / 2]
  const size: Size = [p.w, p.y1 - p.y0, p.d]
  const grain = isGrain(p.mat)
  const [cos, sin] = [Math.cos(p.yaw ?? 0), Math.sin(p.yaw ?? 0)]
  const [at, n] = [new THREE.Vector3(), new THREE.Vector3()]
  for (const { position, normal, shade } of shapeOf(p, lite))
    for (let i = 0; i < shade.length; i++) {
      const k = i * 3
      at.set(position[k]! * cos + position[k + 2]! * sin + cx, position[k + 1]! + cy, position[k + 2]! * cos - position[k]! * sin + cz)
      n.set(normal[k]! * cos + normal[k + 2]! * sin, normal[k + 1]!, normal[k + 2]! * cos - normal[k]! * sin)
      const [u, w] = p.mat === 'rug' ? rugSpot(p, at) : patternAt(at, n, size, grain)
      b.vertex(at.x, at.y, at.z, n.x, n.y, n.z, u, w, colour, shade[i]!)
    }
}

function rugSpot(p: Part, v: THREE.Vector3): [number, number] {
  const [x, z] = [(v.x - p.x) / p.w, (v.z - p.z) / p.d]
  const [a, b] = p.w > p.d ? [z, x] : [x, z]
  return [((p.tile ?? 0) + 0.005 + a * 0.99) / 4, b]
}

const SPREAD = 0.18
const DARK = 0.4
export function buildShadows(spots: { rect: Rect; y: number }[]): THREE.BufferGeometry {
  const position: number[] = []
  const colour: number[] = []
  for (const { rect: r, y } of spots) {
    const inset = Math.min(0.06, (r.maxX - r.minX) / 4, (r.maxZ - r.minZ) / 4)
    const ring = (grow: number): [number, number][] => [[r.minX - grow, r.minZ - grow], [r.maxX + grow, r.minZ - grow], [r.maxX + grow, r.maxZ + grow], [r.minX - grow, r.maxZ + grow]]
    const put = ([x, z]: [number, number], alpha: number) => {
      position.push(x, y, z)
      colour.push(0.1, 0.08, 0.06, alpha)
    }
    const rings = [ring(-inset), ring(SPREAD * 0.3), ring(SPREAD)]
    const alphas = [DARK, DARK * 0.42, 0]
    for (const i of [0, 2, 1, 0, 3, 2]) put(rings[0]![i]!, DARK)
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        const [near, far] = [rings[k]!, rings[k + 1]!]
        put(near[i]!, alphas[k]!); put(near[j]!, alphas[k]!); put(far[j]!, alphas[k + 1]!)
        put(near[i]!, alphas[k]!); put(far[j]!, alphas[k + 1]!); put(far[i]!, alphas[k + 1]!)
      }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4))
  g.computeBoundingSphere()
  return g
}

export function buildMeshes(parts: Part[], lite = false): Map<Bucket, THREE.BufferGeometry> {
  const builders = new Map<Bucket, Builder>()
  const colours = new Map<Material, THREE.Color>()
  const walls = parts.filter((p) => p.layer === 'wall')
  for (const p of parts) {
    if ((lite && p.fine) || p.model) continue
    const bucket = bucketOf(p.mat, lite)
    let b = builders.get(bucket)
    if (!b) builders.set(bucket, (b = new Builder()))
    let c = colours.get(p.mat)
    if (!c) colours.set(p.mat, (c = new THREE.Color(COLOURS[p.mat] ?? '#ffffff')))
    if (p.layer === 'wall') addWall(b, p, walls, c)
    else if (!p.shape || p.shape === 'box') addBox(b, p, c)
    else addShape(b, p, c, lite)
  }
  solids.clear()
  return new Map([...builders].map(([k, b]) => [k, b.build()]))
}

export const WALL_TILE_SIZE: [number, number] = [1.2, TILE_TOP]
