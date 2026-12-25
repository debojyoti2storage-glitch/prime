/** Merges a flat's parts into one mesh per surface, so a whole furnished flat takes under twenty draw calls. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Rect } from '../lib/geometry'
import { TILE_TOP, fillRects, type Material, type Part } from '../lib/interior'

/** Colours, stored per corner, so that things with the same shine share one mesh. */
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
/** With weak graphics nothing shines, so plain colours all go together. */
const DULL = new Set<Bucket>(['wall', 'gloss', 'metal'])

function bucketOf(m: Material, lite: boolean): Bucket {
  const b = OF[m] ?? 'plain'
  return lite && DULL.has(b) ? 'plain' : b
}

class Builder {
  position: number[] = []
  normal: number[] = []
  uv: number[] = []
  color: number[] = []

  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, c: THREE.Color, shade: number) {
    this.position.push(p.x, p.y, p.z)
    this.normal.push(n.x, n.y, n.z)
    this.uv.push(u, v)
    this.color.push(c.r * shade, c.g * shade, c.b * shade)
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.computeBoundingSphere()
    return g
  }
}

// Corner order per face, seen from outside: (x, y, z) as 0/1.
const FACES: [number, number, number][][] = [
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
]
type Size = [number, number, number]

/** Where the pattern lies on a surface looking along `n`; `grain` turns it to the long side. */
function patternAt(p: THREE.Vector3, n: THREE.Vector3, size: Size, grain: boolean): [number, number] {
  const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]
  const [a, b] = x > y && x > z ? ([2, 1] as const) : y > z ? ([0, 2] as const) : ([0, 1] as const)
  const at = [p.x, p.y, p.z]
  return grain && size[a] > size[b] ? [at[b]!, at[a]!] : [at[a]!, at[b]!]
}

const FIT = [[0, 0], [1, 0], [1, 1], [0, 1]] as const
/** Materials whose picture is stretched over the whole face instead of repeating. */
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
  // The two broad faces of a door leaf or picture.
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
      b.vertex(c, n, u, w, colour, 1)
    }
  })
}

/** Neighbouring pieces overlap by this much, so that no gap shows between them. */
const JOIN = 0.0015

/**
 * A piece of wall, without the sides that touch another piece: those would show as thin lines where the two meet.
 * `walls` are all wall pieces of the flat.
 */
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
      b.vertex(c, n, u, w, colour, 1)
    }
  }
  for (const side of [-1, 1] as const) {
    const x = side < 0 ? p.x : p.x + p.w
    const z = side < 0 ? p.z : p.z + p.d
    const touchX = walls.filter((q) => q !== p && q.x < x + side * e && q.x + q.w > x + side * e)
    const touchZ = walls.filter((q) => q !== p && q.z < z + side * e && q.z + q.d > z + side * e)
    // Here a rectangle is "along the wall" by "height".
    for (const r of fillRects([{ minX: p.z, maxX: p.z + p.d, minZ: p.y0, maxZ: p.y1 }], touchX.map((q) => ({ minX: q.z, maxX: q.z + q.d, minZ: q.y0, maxZ: q.y1 }))))
      quad((s, t) => [x, t, s], [side, 0, 0], r)
    for (const r of fillRects([{ minX: p.x, maxX: p.x + p.w, minZ: p.y0, maxZ: p.y1 }], touchZ.map((q) => ({ minX: q.x, maxX: q.x + q.w, minZ: q.y0, maxZ: q.y1 }))))
      quad((s, t) => [s, t, z], [0, 0, side], r)
    quad((s, t) => [s, side < 0 ? p.y0 : p.y1, t], [0, side, 0], { minX: p.x, maxX: p.x + p.w, minZ: p.z, maxZ: p.z + p.d })
  }
}

type Shape = { position: THREE.Vector3; normal: THREE.Vector3; shade: number }[]
const lens = (v: number) => Math.sqrt(Math.max(0, 1 - v * v * v * v))

/** A grid of points turned into triangles, with smooth normals. */
function surface(cols: number, rows: number, at: (u: number, v: number) => [number, number, number], shade: (u: number, v: number) => number = () => 1): Shape {
  const position: number[] = []
  const index: number[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) position.push(...at(i / cols, j / rows))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i
      index.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  const out = index.map((i) => ({
    position: new THREE.Vector3().fromBufferAttribute(pos, i),
    normal: new THREE.Vector3().fromBufferAttribute(nor, i),
    shade: shade((i % (cols + 1)) / cols, Math.floor(i / (cols + 1)) / rows),
  }))
  g.dispose()
  return out
}

/** The other side of a thin sheet. */
function behind(s: Shape, shade: (front: number) => number = (v) => v): Shape {
  const out: Shape = []
  for (let i = 0; i < s.length; i += 3)
    for (const k of [0, 2, 1]) {
      const c = s[i + k]!
      out.push({ position: c.position.clone(), normal: c.normal.clone().negate(), shade: shade(c.shade) })
    }
  return out
}

/** All shapes stand round their own centre, and are then turned and moved into place. */
function shapeOf(p: Part, lite: boolean): Shape {
  const [w, h, d] = [p.w, p.y1 - p.y0, p.d]
  const lean = p.lean ?? { x: 0, z: 0 }
  const bend = (y: number, x: number, z: number): [number, number, number] => {
    const t = y / h + 0.5
    return [x + lean.x * t, y, z + lean.z * t]
  }
  switch (p.shape) {
    case 'pillow': {
      // Thin along its smallest side.
      const n = lite ? 6 : 10
      const flat = h <= d && h <= w
      const alongX = !flat && d <= w
      const half = (sign: number) =>
        surface(n, n, (u, v) => {
          const [a, b] = [u * 2 - 1, v * 2 - 1]
          const thick = sign * lens(a) * lens(b) * 0.5
          // Sides curve in a little between the corners.
          const [aa, bb] = [(a * (1 - 0.07 * (1 - b * b))) / 2, (b * (1 - 0.07 * (1 - a * a))) / 2]
          return flat ? [aa * w, thick * h, -bb * d * sign] : alongX ? bend(bb * h, aa * w * sign, thick * d) : bend(bb * h, thick * w, -aa * d * sign)
        }, (u, v) => 0.82 + 0.18 * lens(u * 2 - 1) * lens(v * 2 - 1))
      return [...half(1), ...half(-1)]
    }
    case 'drape': {
      const rumple = p.rumple ?? 0
      const n = rumple > 0.01 ? (lite ? 24 : 52) : lite ? 12 : 26
      // Folds run across the cloth, wander a little and come in uneven sizes.
      const fold = (gx: number, gz: number) => {
        const [long, short] = w > d ? [gx, gz] : [gz, gx]
        const t = short * 27 + Math.sin(long * 4.1) * 1.1 + Math.sin(long * 9.7 + short * 6) * 0.35
        return Math.pow(0.5 + 0.5 * Math.sin(t), 1.6) * (0.55 + 0.45 * Math.sin(short * 7.3 + long * 1.9))
      }
      const r = Math.min(0.055, w / 4, d / 4, h / 2)
      const side = (t: number, size: number): [number, number] => {
        // Distance along the cloth from its middle: flat, round the edge, then down.
        const flat = size / 2 - r
        const s = Math.abs(t) * (flat + (Math.PI / 2) * r + h - r)
        const sign = Math.sign(t)
        if (s <= flat) return [sign * s, 0]
        const a = (s - flat) / r
        if (a < Math.PI / 2) return [sign * (flat + Math.sin(a) * r), r * (1 - Math.cos(a))]
        return [(sign * size) / 2, r + (s - flat - (Math.PI / 2) * r)]
      }
      return surface(n, n, (u, v) => {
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
      })
    }
    case 'tufted': {
      // A padded board with buttons in a diamond pattern and a curved top.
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
      return [...board, ...behind(board)]
    }
    case 'folds': {
      const alongX = w >= d
      const [long, deep] = alongX ? [w, d] : [d, w]
      const count = Math.max(3, Math.round(long / 0.075))
      const wave = (u: number) => Math.sin(u * count * Math.PI * 2)
      const front = surface(count * (lite ? 4 : 8), 4, (u, v) => {
        // Gathered at the rod, a little looser towards the floor.
        const s = (u - 0.5) * long * (0.94 + 0.06 * (1 - v))
        const out = wave(u) * deep * (0.36 + 0.1 * (1 - v)) + 0.006 * Math.sin(u * 40 + v * 5) * (1 - v)
        return alongX ? [s, (v - 0.5) * h, out] : [out, (v - 0.5) * h, -s]
      }, (u) => 0.8 + 0.2 * wave(u))
      return [...front, ...behind(front, (v) => 1.6 - v)]
    }
    case 'blade': {
      const front = surface(2, lite ? 3 : 5, (u, v) => {
        const wide = Math.sin(Math.PI * (0.12 + v * 0.88)) * (u - 0.5) * w * 1.5
        // Rises first, then bends over; the middle rib lies deeper.
        return [wide, (v - 0.5 * v * v * Math.min(1, Math.hypot(lean.x, lean.z) / h)) * h - h / 2, lean.z * v * v + Math.abs(u - 0.5) * w * 0.5]
      }, (_, v) => 0.62 + 0.38 * v)
      return [...front, ...behind(front)]
    }
    default: {
      const radius = p.radius ?? 0.02
      const g =
        p.shape === 'cylinder' ? new THREE.CylinderGeometry(0.5 * (p.taper ?? 1), 0.5, 1, p.w < 0.08 ? 10 : lite ? 16 : 28)
        : p.shape === 'ball' ? new THREE.SphereGeometry(0.5, 14, 10)
        : new RoundedBoxGeometry(w, h, d, lite || radius < 0.02 ? 1 : radius > 0.045 ? 4 : 2, radius)
      const flat = g.index ? g.toNonIndexed() : g
      const pos = flat.getAttribute('position')
      const nor = flat.getAttribute('normal')
      const [sx, sy, sz]: Size = p.shape === 'soft' ? [1, 1, 1] : [w, h, d]
      const out: Shape = []
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) * sy
        out.push({
          position: new THREE.Vector3(...bend(y, pos.getX(i) * sx, pos.getZ(i) * sz)),
          normal: new THREE.Vector3(nor.getX(i) / sx, nor.getY(i) / sy, nor.getZ(i) / sz).normalize(),
          // A little darker underneath, where cushions meet.
          shade: p.shape === 'soft' ? 0.88 + 0.12 * Math.min(1, (y / h + 0.5) * 2) : 1,
        })
      }
      if (flat !== g) flat.dispose()
      g.dispose()
      return out
    }
  }
}

const UP = new THREE.Vector3(0, 1, 0)

function addShape(b: Builder, p: Part, colour: THREE.Color, lite: boolean) {
  const centre = new THREE.Vector3(p.x + p.w / 2, (p.y0 + p.y1) / 2, p.z + p.d / 2)
  const size: Size = [p.w, p.y1 - p.y0, p.d]
  const grain = isGrain(p.mat)
  for (const { position: v, normal: n, shade } of shapeOf(p, lite)) {
    if (p.yaw) {
      v.applyAxisAngle(UP, p.yaw)
      n.applyAxisAngle(UP, p.yaw)
    }
    v.add(centre)
    const [u, w] = p.mat === 'rug' ? rugSpot(p, v) : patternAt(v, n, size, grain)
    b.vertex(v, n, u, w, colour, shade)
  }
}

/** The rug's picture lies with its long side along the rug. Four rugs share one picture. */
function rugSpot(p: Part, v: THREE.Vector3): [number, number] {
  const [x, z] = [(v.x - p.x) / p.w, (v.z - p.z) / p.d]
  const [a, b] = p.w > p.d ? [z, x] : [x, z]
  return [((p.tile ?? 0) + 0.005 + a * 0.99) / 4, b]
}

const SPREAD = 0.18
const DARK = 0.4
/** Soft dark patches on the floor round the foot of each piece, fading out sideways. */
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
    // Two steps outwards, so that the edge fades like a real shadow.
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

/** `lite` leaves out small details and uses fewer triangles and surfaces. */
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
  return new Map([...builders].map(([k, b]) => [k, b.build()]))
}

/** Metres covered by one copy of the wall tile picture: floor to the top of the tiles. */
export const WALL_TILE_SIZE: [number, number] = [1.2, TILE_TOP]
