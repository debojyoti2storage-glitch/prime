/** Collects small plain-coloured pieces (boxes, pipes, curved sheets) into one mesh, for the roof, the parking level and the cars. */
import * as THREE from 'three'
import type { Dial } from './lamps'

export type V3 = [number, number, number]
/** Colour, roughness, share of metal, and how strongly it shines of itself in the evening. */
export interface Finish {
  colour: string
  rough?: number
  metal?: number
  glow?: number
}
/** For a spot and the way it faces: share of the sky's light reaching it, lamplight falling on it in the evening, and how clean it is (1 = its own colour). */
export type Light = (x: number, y: number, z: number, ny: number) => [sky: number, lamp: number, clean?: number]

const finish = (f: string | Finish): Finish => (typeof f === 'string' ? { colour: f } : f)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

export class Kit {
  private position: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private colour: number[] = []
  private look: number[] = []
  private index: number[] = []
  private place = new THREE.Matrix4()
  private p = new THREE.Vector3()
  private n = new THREE.Vector3()
  private c = new THREE.Color()

  constructor(private light: Light = () => [1, 0]) {}

  get triangles() {
    return this.index.length / 3
  }

  /** Everything added from now on is moved here; `turn` is clockwise on the plan, 0 looks along +x. */
  at(x = 0, y = 0, z = 0, turn = 0): this {
    this.place.makeRotationY(-turn).setPosition(x, y, z)
    return this
  }

  private vertex(p: V3, n: V3, f: Finish): number {
    this.p.set(...p).applyMatrix4(this.place)
    this.n.set(...n).transformDirection(this.place)
    const [x, y, z] = [Math.abs(this.n.x), Math.abs(this.n.y), Math.abs(this.n.z)]
    const [sky, lamp, clean = 1] = this.light(this.p.x, this.p.y, this.p.z, this.n.y)
    this.position.push(this.p.x, this.p.y, this.p.z)
    this.normal.push(this.n.x, this.n.y, this.n.z)
    // The pattern lies flat on whichever side the piece shows most, in metres.
    if (y > x && y > z) this.uv.push(this.p.x, this.p.z)
    else this.uv.push(x > z ? this.p.z : this.p.x, this.p.y)
    this.c.set(f.colour)
    this.colour.push(this.c.r * clean, this.c.g * clean, this.c.b * clean)
    this.look.push(f.rough ?? 0.85, f.metal ?? 0, (f.glow ?? 0) + lamp, sky)
    return this.position.length / 3 - 1
  }

  /** Flat four-cornered piece, corners anticlockwise seen from outside, cut up into nu x nv for gradual shading. */
  quad(a: V3, b: V3, c: V3, d: V3, look: string | Finish, nu = 1, nv = 1): this {
    const f = finish(look)
    const n = unit(cross(sub(c, a), sub(d, b)))
    const start = this.position.length / 3
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.vertex(mix3(mix3(a, b, i / nu), mix3(d, c, i / nu), j / nv), n, f)
    this.cells(start, nu + 1, nv + 1)
    return this
  }

  private cells(start: number, cols: number, rows: number) {
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const k = start + j * cols + i
        this.index.push(k, k + 1, k + cols + 1, k, k + cols + 1, k + cols)
      }
  }

  /** Box from corner to corner. `skip` leaves out hidden sides: any of x X y Y z Z (capital = far side). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: string | Finish, { step = 99, skip = '' } = {}): this {
    const nx = Math.ceil((x1 - x0) / step)
    const ny = Math.ceil((y1 - y0) / step)
    const nz = Math.ceil((z1 - z0) / step)
    if (!skip.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], look, nz, ny)
    if (!skip.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], look, nz, ny)
    if (!skip.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], look, nx, nz)
    if (!skip.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], look, nx, nz)
    if (!skip.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], look, nx, ny)
    if (!skip.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], look, nx, ny)
    return this
  }

  /** Smooth sheet through rows of points. Seen from outside, rows go up and columns to the right. */
  sheet(rows: V3[][], look: string | Finish): this {
    const f = finish(look)
    const cols = rows[0]!.length
    const normals = rows.map((r) => r.map((): V3 => [0, 0, 0]))
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const n = cross(sub(rows[j + 1]![i + 1]!, rows[j]![i]!), sub(rows[j + 1]![i]!, rows[j]![i + 1]!))
        for (const [a, b] of [[j, i], [j, i + 1], [j + 1, i], [j + 1, i + 1]] as const) {
          const m = normals[a]![b]!
          for (const k of [0, 1, 2] as const) m[k] += n[k]
        }
      }
    const start = this.position.length / 3
    rows.forEach((r, j) => r.forEach((p, i) => this.vertex(p, unit(normals[j]![i]!), f)))
    this.cells(start, cols, rows.length)
    return this
  }

  /** Flat many-sided piece, corners anticlockwise seen from outside, bulging nowhere inwards. */
  fan(points: V3[], look: string | Finish): this {
    const f = finish(look)
    const n = unit(cross(sub(points[1]!, points[0]!), sub(points[2]!, points[0]!)))
    const start = this.position.length / 3
    for (const p of points) this.vertex(p, n, f)
    for (let i = 1; i < points.length - 1; i++) this.index.push(start, start + i, start + i + 1)
    return this
  }

  /** Round pipe or tank from a to b, with radius r at a and r2 at b, and lids where asked. */
  pipe(a: V3, b: V3, r: number, look: string | Finish, { sides = 8, r2 = r, lid = false } = {}): this {
    const f = finish(look)
    const along = unit(sub(b, a))
    const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
    const up = cross(side, along)
    const ring = (at: V3, radius: number) =>
      Array.from({ length: sides + 1 }, (_, i): [V3, V3] => {
        const t = (i / sides) * Math.PI * 2
        const n: V3 = [0, 1, 2].map((k) => Math.cos(t) * side[k]! - Math.sin(t) * up[k]!) as V3
        return [[at[0] + n[0] * radius, at[1] + n[1] * radius, at[2] + n[2] * radius], n]
      })
    const [low, high] = [ring(a, r), ring(b, r2)]
    const start = this.position.length / 3
    for (const [p, n] of [...low, ...high]) this.vertex(p, n, f)
    this.cells(start, sides + 1, 2)
    if (lid) {
      this.fan(high.slice(0, sides).map(([p]) => p), look)
      this.fan(low.slice(0, sides).map(([p]) => p).reverse(), look)
    }
    return this
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    const set = (name: string, data: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    set('position', this.position, 3)
    set('normal', this.normal, 3)
    set('uv', this.uv, 2)
    set('color', this.colour, 3)
    set('aLook', this.look, 4)
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}

/** Clear lacquer only on what is smooth enough to be painted metal or glass. */
const LACQUER = 0.4

/**
 * Lets a standard, physical or, for the lighter look, Lambert material (with `vertexColors`) take its finish and lamplight from the mesh.
 * `sky` dims only the light of the sky, which has no shadows of its own under a building; sunlight is left alone.
 */
export function kitLook(lamps: Dial, lite: boolean) {
  return {
    ...(lite ? {} : { roughness: 1, metalness: 1 }),
    onBeforeCompile: (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uKitLamps = lamps
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute vec4 aLook;\nvarying vec4 vLook;\nvoid main() {\nvLook = aLook;')
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uKitLamps;\nvarying vec4 vLook;\nvoid main() {')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(1.0, roughnessFactor * vLook.x);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vLook.y;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.84, 0.64) * vLook.z * uKitLamps;')
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
            material.clearcoat *= step(vLook.x, ${LACQUER.toFixed(2)});
          #endif`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          irradiance *= vLook.w;
          #ifdef RE_IndirectSpecular
            radiance *= vLook.w;
          #endif
          #ifdef USE_CLEARCOAT
            clearcoatRadiance *= vLook.w;
          #endif`)
    },
    customProgramCacheKey: () => 'kit',
  }
}

/**
 * The shadow material of one mesh, for meshes whose surface has a picture. The one Three.js shares between all meshes
 * remembers the last picture, and would load it again after it was released.
 */
export const ownShadow = () => new THREE.MeshDepthMaterial()
