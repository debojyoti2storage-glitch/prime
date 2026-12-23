/** Merges a flat's parts into one mesh per surface, so a whole furnished flat takes about ten draw calls. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Rect } from '../lib/geometry'
import type { Material, Part } from '../lib/interior'
import { TEXTURES } from './textures'

/** Plain colours, stored per corner, so all plain things share one mesh. */
const PLAIN: Partial<Record<Material, string>> = {
  wall: '#f3efe6', cap: '#4a4742', slab: '#cfc9bd', skirting: '#dedbd4', ceiling: '#fbfaf6',
  frame: '#3d2c27', curtain: '#8c7b69', railing: '#26282b',
  wood: '#96694a', cupboard: '#ded6c8', kitchenAccent: '#a5522f', granite: '#1d1f22', metal: '#a9adb1', steel: '#c3c7ca',
  black: '#1b1c1f', ceramic: '#fbfbfa', tray: '#c8cccb',
  sofa: '#7d7268', sofaLight: '#9a8d80', cushion: '#dccbae', accent: '#cf8f45', rug: '#a3968a', rugLight: '#e0d6c8',
  linen: '#faf8f4', bedspread: '#7f96a8', throw: '#c9a27a', pot: '#d3c5b2', leaf: '#4b7a45', leafLight: '#7aa35c',
  artSky: '#cfdfe4', artHill: '#6f8f86', artField: '#d9b98a',
}

export type Bucket = 'plain' | 'glass' | 'glow' | 'mirror' | keyof typeof TEXTURES

/** Which plain-coloured things are cloth, and which are wood. */
const WOVEN = new Set<Material>(['sofa', 'sofaLight', 'cushion', 'accent', 'rug', 'rugLight', 'linen', 'bedspread', 'throw', 'curtain'])

function bucketOf(m: Material): Bucket {
  if (WOVEN.has(m)) return 'fabric'
  if (m === 'wood') return 'grain'
  if (m === 'glass' || m === 'glow' || m === 'mirror') return m
  return m in TEXTURES ? (m as keyof typeof TEXTURES) : 'plain'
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
/** Where the pattern lies on a surface looking along `n`; `along` turns wood grain to the long side. */
function patternAt(p: THREE.Vector3, n: THREE.Vector3, size: [number, number, number], grain: boolean): [number, number] {
  const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]
  const [a, b] = x > y && x > z ? ([2, 1] as const) : y > z ? ([0, 2] as const) : ([0, 1] as const)
  const at = [p.x, p.y, p.z]
  return grain && size[a] > size[b] ? [at[b]!, at[a]!] : [at[a]!, at[b]!]
}

const FIT = [[0, 0], [1, 0], [1, 1], [0, 1]] as const

function addBox(b: Builder, p: Part, colour: THREE.Color) {
  const cx = p.x + p.w / 2
  const cz = p.z + p.d / 2
  const cos = Math.cos(p.yaw ?? 0)
  const sin = Math.sin(p.yaw ?? 0)
  const corner = ([i, j, k]: [number, number, number]) => {
    const x = (i - 0.5) * p.w + (j ? (p.lean?.x ?? 0) : 0)
    const z = (k - 0.5) * p.d + (j ? (p.lean?.z ?? 0) : 0)
    return new THREE.Vector3(cx + x * cos + z * sin, j ? p.y1 : p.y0, cz - x * sin + z * cos)
  }
  const fit = p.mat === 'door'
  const grain = p.mat === 'wood'
  const size: [number, number, number] = [p.w, p.y1 - p.y0, p.d]
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  FACES.forEach((face, f) => {
    const v = face.map(corner)
    const n = new THREE.Vector3().crossVectors(e1.subVectors(v[1]!, v[0]!), e2.subVectors(v[2]!, v[0]!)).normalize()
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const c = v[i]!
      const [u, w] = fit ? FIT[i]! : grain ? patternAt(c, n, size, true) : f < 2 ? [c.z, c.y] : f < 4 ? [c.x, c.z] : [c.x, c.y]
      // Walls darken slightly where they meet the floor.
      const shade = p.mat === 'wall' && c.y < 0.01 && f !== 2 ? 0.86 : 1
      b.vertex(c, n, u, w, colour, shade)
    }
  })
}

const round = {
  cylinder: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 20).toNonIndexed(),
  ball: () => new THREE.IcosahedronGeometry(0.5, 2),
}

function addRound(b: Builder, p: Part, source: THREE.BufferGeometry, colour: THREE.Color) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(p.x + p.w / 2, (p.y0 + p.y1) / 2, p.z + p.d / 2),
    new THREE.Quaternion(),
    new THREE.Vector3(p.w, p.y1 - p.y0, p.d),
  )
  const nm = new THREE.Matrix3().getNormalMatrix(m)
  const pos = source.getAttribute('position')
  const nor = source.getAttribute('normal')
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m)
    n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()
    const [u, w] = patternAt(v, n, [p.w, p.y1 - p.y0, p.d], p.mat === 'wood')
    b.vertex(v, n, u, w, colour, 1)
  }
}

function addSoft(b: Builder, p: Part, colour: THREE.Color) {
  const size: [number, number, number] = [p.w, p.y1 - p.y0, p.d]
  const g = new RoundedBoxGeometry(...size, 2, p.radius ?? 0.02)
  const at = new THREE.Vector3(p.x + p.w / 2, (p.y0 + p.y1) / 2, p.z + p.d / 2)
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()
  const corner = (i: number) => {
    v.fromBufferAttribute(pos, i).add(at)
    n.fromBufferAttribute(nor, i)
    const [u, w] = patternAt(v, n, size, p.mat === 'wood')
    // A little darker underneath, where cushions meet.
    b.vertex(v, n, u, w, colour, 0.9 + 0.1 * Math.min(1, Math.max(0, (v.y - p.y0) / size[1]) * 2))
  }
  if (g.index) for (let i = 0; i < g.index.count; i++) corner(g.index.getX(i))
  else for (let i = 0; i < pos.count; i++) corner(i)
  g.dispose()
}

const SPREAD = 0.16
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
    const [inner, outer] = [ring(-inset), ring(SPREAD)]
    for (const i of [0, 2, 1, 0, 3, 2]) put(inner[i]!, 0.34)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      put(inner[i]!, 0.34); put(inner[j]!, 0.34); put(outer[j]!, 0)
      put(inner[i]!, 0.34); put(outer[j]!, 0); put(outer[i]!, 0)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4))
  g.computeBoundingSphere()
  return g
}

export function buildMeshes(parts: Part[]): Map<Bucket, THREE.BufferGeometry> {
  const builders = new Map<Bucket, Builder>()
  const shapes = { cylinder: round.cylinder(), ball: round.ball() }
  const colours = new Map<Material, THREE.Color>()
  for (const p of parts) {
    const bucket = bucketOf(p.mat)
    let b = builders.get(bucket)
    if (!b) builders.set(bucket, (b = new Builder()))
    let c = colours.get(p.mat)
    if (!c) colours.set(p.mat, (c = new THREE.Color(PLAIN[p.mat] ?? '#ffffff')))
    if (p.shape === 'soft') addSoft(b, p, c)
    else if (p.shape === 'cylinder' || p.shape === 'ball') addRound(b, p, shapes[p.shape], c)
    else addBox(b, p, c)
  }
  shapes.cylinder.dispose()
  shapes.ball.dispose()
  return new Map([...builders].map(([k, b]) => [k, b.build()]))
}
