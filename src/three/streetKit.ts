/** Builds many plain-coloured shapes into one mesh, with colour, lamp glow and shine stored per corner. */
import * as THREE from 'three'
import type { Dial } from './lamps'
import type { Point } from './plane'

export type P3 = [number, number, number]

export interface Coat {
  /** Lamplight given off in the evening. */
  lamp?: string
  /** Roughness, 0 to 1. */
  rough?: number
  /** Shade at the lower and the upper edge, for soft contact shading. */
  low?: number
  high?: number
}

const up: P3 = [0, 1, 0]
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

export class Paint {
  private position: number[] = []
  private normal: number[] = []
  private color: number[] = []
  private glow: number[] = []
  private index: number[] = []
  private tones = new Map<string, THREE.Color>()

  private tone(hex: string): THREE.Color {
    let c = this.tones.get(hex)
    if (!c) this.tones.set(hex, (c = new THREE.Color(hex)))
    return c
  }

  private corner(p: P3, n: P3, c: THREE.Color, shade: number, lamp: THREE.Color | null, rough: number) {
    this.position.push(...p)
    this.normal.push(...n)
    this.color.push(c.r * shade, c.g * shade, c.b * shade)
    this.glow.push(lamp ? lamp.r * 255 : 0, lamp ? lamp.g * 255 : 0, lamp ? lamp.b * 255 : 0, rough * 255)
  }

  /** Corners anticlockwise from outside, starting at the lower left; the first two are the lower edge. */
  quad(a: P3, b: P3, c: P3, d: P3, colour: string, { lamp, rough = 0.9, low = 1, high = 1 }: Coat = {}) {
    const n = cross(minus(b, a), minus(d, a))
    const l = Math.hypot(...n) || 1
    const unit: P3 = [n[0] / l, n[1] / l, n[2] / l]
    const [tone, light, i] = [this.tone(colour), lamp ? this.tone(lamp) : null, this.position.length / 3]
    this.corner(a, unit, tone, low, light, rough)
    this.corner(b, unit, tone, low, light, rough)
    this.corner(c, unit, tone, high, light, rough)
    this.corner(d, unit, tone, high, light, rough)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  private triangle(a: P3, b: P3, c: P3, colour: string, coat: Coat) {
    this.quad(a, b, c, c, colour, coat)
    this.index.length -= 3
  }

  /** A box standing on `y`, without its underside unless asked. Turned like `Volume` in plane.ts. */
  box(cx: number, y: number, cz: number, w: number, h: number, d: number, colour: string, turn = 0, coat: Coat & { under?: boolean; open?: boolean } = {}) {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const at = (x: number, py: number, z: number): P3 => [cx + x * cos - z * sin, py, cz + x * sin + z * cos]
    const [a, b, t] = [w / 2, d / 2, y + h]
    const flat = { ...coat, low: coat.high, high: coat.high }
    this.quad(at(-a, y, b), at(a, y, b), at(a, t, b), at(-a, t, b), colour, coat)
    this.quad(at(a, y, -b), at(-a, y, -b), at(-a, t, -b), at(a, t, -b), colour, coat)
    this.quad(at(a, y, b), at(a, y, -b), at(a, t, -b), at(a, t, b), colour, coat)
    this.quad(at(-a, y, -b), at(-a, y, b), at(-a, t, b), at(-a, t, -b), colour, coat)
    if (!coat.open) this.quad(at(-a, t, b), at(a, t, b), at(a, t, -b), at(-a, t, -b), colour, flat)
    if (coat.under) this.quad(at(-a, y, -b), at(a, y, -b), at(a, y, b), at(-a, y, b), colour, { ...coat, high: coat.low })
  }

  /** A round bar between two points; `r1` at the first and `r2` at the second. */
  tube(from: P3, to: P3, r1: number, r2: number, sides: number, colour: string, caps = false, coat: Coat = {}) {
    const axis = minus(to, from)
    const l = Math.hypot(...axis) || 1
    const a: P3 = [axis[0] / l, axis[1] / l, axis[2] / l]
    const side = cross(Math.abs(a[1]) > 0.9 ? [1, 0, 0] : up, a)
    const s = Math.hypot(...side)
    const u: P3 = [side[0] / s, side[1] / s, side[2] / s]
    const v = cross(a, u)
    const ring = (c: P3, r: number, k: number): P3 => {
      const t = (k / sides) * Math.PI * 2
      const [x, y] = [Math.cos(t) * r, Math.sin(t) * r]
      return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y]
    }
    for (let k = 0; k < sides; k++) {
      this.quad(ring(from, r1, k), ring(from, r1, k + 1), ring(to, r2, k + 1), ring(to, r2, k), colour, coat)
      if (caps) {
        this.triangle(to, ring(to, r2, k), ring(to, r2, k + 1), colour, coat)
        this.triangle(from, ring(from, r1, k + 1), ring(from, r1, k), colour, coat)
      }
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('aGlow', new THREE.Uint8BufferAttribute(this.glow, 4, true))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}

/** One upright wall: `s` runs along it from the left as seen from outside, `out` away from it. */
export class Face {
  private x: number
  private z: number
  private u: Point
  private n: Point
  private paint: Paint
  constructor(paint: Paint, x: number, z: number, u: Point) {
    this.paint = paint
    this.x = x
    this.z = z
    this.u = u
    this.n = { x: -u.z, z: u.x }
  }
  at(s: number, y: number, out = 0): P3 {
    return [this.x + this.u.x * s + this.n.x * out, y, this.z + this.u.z * s + this.n.z * out]
  }
  /** Flat piece facing outwards. */
  front(s0: number, s1: number, y0: number, y1: number, out: number, colour: string, coat?: Coat) {
    this.paint.quad(this.at(s0, y0, out), this.at(s1, y0, out), this.at(s1, y1, out), this.at(s0, y1, out), colour, coat)
  }
  /** Horizontal piece facing up, or down when `down`. */
  level(s0: number, s1: number, y: number, out0: number, out1: number, colour: string, down = false, coat?: Coat) {
    const [a, b, c, d] = [this.at(s0, y, out1), this.at(s1, y, out1), this.at(s1, y, out0), this.at(s0, y, out0)]
    if (down) this.paint.quad(d, c, b, a, colour, coat)
    else this.paint.quad(a, b, c, d, colour, coat)
  }
  /** Upright piece across the wall, facing towards larger `s` when `right`. */
  cheek(s: number, y0: number, y1: number, out0: number, out1: number, right: boolean, colour: string, coat?: Coat) {
    const [a, b] = right ? [out1, out0] : [out0, out1]
    this.paint.quad(this.at(s, y0, a), this.at(s, y0, b), this.at(s, y1, b), this.at(s, y1, a), colour, coat)
  }
  /** Box standing out from the wall between `out0` and `out1`. */
  block(s0: number, s1: number, y0: number, y1: number, out0: number, out1: number, colour: string, under = true) {
    this.front(s0, s1, y0, y1, out1, colour)
    this.level(s0, s1, y1, out0, out1, colour)
    if (under) this.level(s0, s1, y0, out0, out1, colour, true, { low: 0.75, high: 0.75 })
    this.cheek(s0, y0, y1, out0, out1, false, colour)
    this.cheek(s1, y0, y1, out0, out1, true, colour)
  }
}

/** Material for `Paint`: glow and shine from the corners, and faint weathering so that walls are not one flat colour. Without `noise` it is the simple kind for the lighter look. */
export function paintMaterial(glow: Dial, noise: THREE.Texture | null) {
  const m = noise ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }) : new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGlow: glow, uNoise: { value: noise } })
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec4 aGlow;\nvarying vec4 vGlow;\nvarying vec3 vPlace;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvPlace = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec4 vGlow;\nvarying vec3 vPlace;\nuniform float uGlow;\nuniform sampler2D uNoise;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vGlow.a, 0.08);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow.rgb * uGlow;')
    if (noise)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float across = vPlace.x * 0.8 + vPlace.z;
        float stain = texture2D(uNoise, vec2(across * 0.11, vPlace.y * 0.018)).r * 0.6 + texture2D(uNoise, vec2(across, vPlace.y) * 0.043).r * 0.4;
        diffuseColor.rgb *= 0.84 + 0.3 * stain;`,
      )
  }
  m.customProgramCacheKey = () => `paint-${noise ? 'grain' : 'plain'}`
  return m
}
