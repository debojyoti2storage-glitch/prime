/** Boundary wall, gate, kerbs, road lines, lamps, poles, bus and e-rickshaws, all painted into one mesh. */
import * as THREE from 'three'
import { RAILWAY } from './neighbourhood'
import { seeded, type Point } from './plane'
import { DRIVES, GATE, GATE_LEAVES, LAWN, PILLAR, ROAD, WALLS, WALL_HEIGHT, WALL_Z } from './site'
import { BED, FOOTPATHS, FOOTPATH_HEIGHT, LAMPS, POLES, TRAFFIC, type Vehicle } from './streetLayout'
import { Face, Paint, type P3 } from './streetKit'

const PLASTER = '#cbc6b9'
const COPING = '#bcae95'
const PLINTH = '#a9a294'
const STONES = ['#ad9a7c', '#b7a589', '#a39072', '#bcab90', '#b09d82']
const JOINT = '#6f6350'
const GREEN = '#5b8468'
const GREEN_DARK = '#4a6d56'
const KERB = ['#b9b6ae', '#adaaa2', '#c1beb6']
const STEEL = '#7d8387'
const CONCRETE = '#a09c94'
const LAMP = '#ffcf8c'
const TYRE = '#1f2022'

export interface Lights {
  /** Where a light is seen: a soft halo in the air. */
  halos: { at: P3; size: number }[]
  /** Where a light falls: a soft patch on the ground or on the wall, spanned by two half-axes. */
  pools: { at: P3; u: P3; v: P3; strength: number }[]
}

function lantern(p: Paint, x: number, y: number, z: number) {
  p.box(x, y, z, 0.12, 0.08, 0.12, '#33373a')
  p.box(x, y + 0.08, z, 0.2, 0.28, 0.2, '#f1e6cf', 0, { lamp: LAMP, rough: 0.4 })
  p.box(x, y + 0.36, z, 0.28, 0.05, 0.28, '#33373a', 0, { under: true })
}

function drawWalls(p: Paint, lights: Lights, lite: boolean) {
  for (const w of WALLS) {
    const along = w.w > w.d
    const long = Math.max(w.w, w.d)
    const t = Math.min(w.w, w.d) / 2
    const posts = Math.max(1, Math.round(long / 4))
    const spot = (i: number) => (i / posts - 0.5) * (long - 0.4)
    const sides = along
      ? [new Face(p, w.cx - long / 2, w.cz + t, { x: 1, z: 0 }), new Face(p, w.cx + long / 2, w.cz - t, { x: -1, z: 0 })]
      : [new Face(p, w.cx + t, w.cz + long / 2, { x: 0, z: -1 }), new Face(p, w.cx - t, w.cz - long / 2, { x: 0, z: 1 })]
    for (const f of sides) {
      f.front(0, long, 0, 0.42, 0.05, PLINTH, { low: 0.72 })
      f.level(0, long, 0.42, 0, 0.05, PLINTH)
      for (let i = 0; i < posts; i++) {
        const [a, b] = [long / 2 + spot(i) + 0.2, long / 2 + spot(i + 1) - 0.2]
        if (lite) {
          f.front(a, b, 0.42, WALL_HEIGHT, 0, PLASTER, { low: 0.88 })
          continue
        }
        // Plaster panel sunk a little into its frame.
        const [a1, b1, y0, y1, deep] = [a + 0.28, b - 0.28, 0.66, WALL_HEIGHT - 0.24, -0.04]
        f.front(a, a1, 0.42, WALL_HEIGHT, 0, PLASTER, { low: 0.86 })
        f.front(b1, b, 0.42, WALL_HEIGHT, 0, PLASTER, { low: 0.86 })
        f.front(a1, b1, 0.42, y0, 0, PLASTER, { low: 0.86, high: 0.9 })
        f.front(a1, b1, y1, WALL_HEIGHT, 0, PLASTER, { low: 0.92, high: 0.78 })
        f.front(a1, b1, y0, y1, deep, PLASTER, { low: 0.92, high: 0.8 })
        f.level(a1, b1, y0, deep, 0, PLASTER)
        f.level(a1, b1, y1, deep, 0, PLASTER, true, { low: 0.7, high: 0.7 })
        f.cheek(a1, y0, y1, deep, 0, true, PLASTER, { low: 0.8, high: 0.8 })
        f.cheek(b1, y0, y1, deep, 0, false, PLASTER, { low: 0.8, high: 0.8 })
      }
    }
    const size = (length: number, width: number): [number, number] => (along ? [length, width] : [width, length])
    const [cw, cd] = size(long, t * 2 + 0.16)
    p.box(w.cx, WALL_HEIGHT, w.cz, cw, 0.09, cd, COPING, 0, { under: true })
    for (let i = 0; i <= posts; i++) {
      const [x, z] = along ? [w.cx + spot(i), w.cz] : [w.cx, w.cz + spot(i)]
      p.box(x, 0, z, 0.4, WALL_HEIGHT + 0.2, 0.42, GREEN, 0, { low: 0.75 })
      p.box(x, WALL_HEIGHT + 0.2, z, 0.52, 0.07, 0.54, GREEN_DARK, 0, { under: true })
      if (i % 2 || (along && Math.abs(x) > 75)) continue
      const top = WALL_HEIGHT + 0.27
      lantern(p, x, top, z)
      lights.halos.push({ at: [x, top + 0.22, z], size: 1.5 })
      if (!w.alongRoad) continue
      lights.pools.push({ at: [x, 1.5, z + 0.24], u: [1.7, 0, 0], v: [0, 1.5, 0], strength: 0.4 })
      lights.pools.push({ at: [x, FOOTPATH_HEIGHT + 0.03, z + 1], u: [2, 0, 0], v: [0, 0, -1], strength: 0.35 })
    }
  }
}

/** Four sloping sides between two levels, for the stepped caps. */
function flare(p: Paint, x: number, z: number, y0: number, y1: number, [w0, d0]: [number, number], [w1, d1]: [number, number], colour: string) {
  const ring = (y: number, w: number, d: number): P3[] => [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]]
  const [a, b] = [ring(y0, w0, d0), ring(y1, w1, d1)]
  for (let i = 0; i < 4; i++) p.quad(a[i]!, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!, colour, { low: 0.7, high: 0.85 })
}

function drawGate(p: Paint, lights: Lights, lite: boolean) {
  const rand = seeded(5)
  for (const side of [-1, 1]) {
    const x = GATE.x + side * (GATE.width / 2 + PILLAR.w / 2)
    const { w, d, h } = PILLAR
    p.box(x, 0, WALL_Z, w + 0.24, 0.45, d + 0.24, PLINTH, 0, { low: 0.75 })
    p.box(x, 0.4, WALL_Z, w, h - 1.2, d, JOINT, 0, { open: true })
    // Dressed stones laid in courses, joints left open between them.
    const walls: [number, number, Point, number][] = [
      [x - w / 2, WALL_Z + d / 2, { x: 1, z: 0 }, w], [x + w / 2, WALL_Z - d / 2, { x: -1, z: 0 }, w],
      [x + w / 2, WALL_Z + d / 2, { x: 0, z: -1 }, d], [x - w / 2, WALL_Z - d / 2, { x: 0, z: 1 }, d],
    ]
    walls.forEach(([fx, fz, u, length], k) => {
      const f = new Face(p, fx, fz, u)
      const rows = 9
      const step = (h - 1.35 - 0.45) / rows
      for (let r = 0; r < rows; r++) {
        const cut = (r + k) % 2 ? [0, 0.36, 1] : [0, 0.64, 1]
        for (let c = 0; c < 2; c++) {
          const [s0, s1] = [cut[c]! * length + (c ? 0.012 : -0.03), cut[c + 1]! * length - (c ? -0.03 : 0.012)]
          const [y0, y1] = [0.46 + r * step + 0.012, 0.46 + (r + 1) * step - 0.012]
          const colour = STONES[Math.floor(rand() * STONES.length)]!
          const shade = 0.92 + rand() * 0.1
          f.front(s0, s1, y0, y1, 0.035, colour, { low: shade * 0.95, high: shade })
          if (lite) continue
          f.level(s0, s1, y1, 0, 0.035, colour)
          f.level(s0, s1, y0, 0, 0.035, colour, true, { low: 0.6, high: 0.6 })
          f.cheek(s0, y0, y1, 0, 0.035, false, colour, { low: 0.8, high: 0.8 })
          f.cheek(s1, y0, y1, 0, 0.035, true, colour, { low: 0.8, high: 0.8 })
        }
      }
    })
    const y = h - 1.34
    p.box(x, y, WALL_Z, w + 0.18, 0.14, d + 0.18, COPING, 0, { under: true })
    p.box(x, y + 0.14, WALL_Z, w + 0.02, 0.5, d + 0.02, STONES[1]!, 0, { low: 0.9, open: true })
    flare(p, x, WALL_Z, y + 0.64, y + 0.94, [w + 0.02, d + 0.02], [w + 0.6, d + 0.6], STONES[0]!)
    p.box(x, y + 0.94, WALL_Z, w + 0.64, 0.16, d + 0.64, COPING, 0, { under: true })
    p.box(x, y + 1.1, WALL_Z, w + 0.86, 0.14, d + 0.86, COPING, 0, { under: true, low: 0.95 })
    p.box(x, y + 1.24, WALL_Z, w + 0.3, 0.12, d + 0.3, STONES[1]!)
    // A lamp on the road face of each pillar.
    p.box(x, 2.95, WALL_Z + d / 2 + 0.12, 0.1, 0.1, 0.24, '#33373a', 0, { under: true })
    p.box(x, 2.6, WALL_Z + d / 2 + 0.2, 0.18, 0.36, 0.18, '#f1e6cf', 0, { lamp: LAMP, under: true, rough: 0.4 })
    lights.halos.push({ at: [x, 2.8, WALL_Z + d / 2 + 0.24], size: 2.4 })
    lights.pools.push({ at: [x, 2.6, WALL_Z + d / 2 + 0.07], u: [0.98, 0, 0], v: [0, 2.1, 0], strength: 0.75 })
  }
  // Leaves of flat bars in a frame, with a solid panel below.
  for (const g of GATE_LEAVES) {
    const [cos, sin] = [Math.cos(g.turn), Math.sin(g.turn)]
    const bar = (s: number, y: number, w: number, h: number, d: number, colour: string) => p.box(g.cx + s * cos, y, g.cz + s * sin, w, h, d, colour, g.turn, { under: h < 0.2 })
    for (const y of [0.14, 0.95, 2.3]) bar(0, y, g.w, 0.09, g.d - 0.02, GREEN_DARK)
    for (const s of [-0.5, 0, 0.5]) bar(s * (g.w - 0.1), 0.14, 0.1, s ? 2.5 : 2.2, g.d, GREEN_DARK)
    bar(0, 0.2, g.w - 0.1, 0.78, 0.03, GREEN)
    const n = lite ? 14 : 30
    for (let i = 1; i < n; i++) bar((i / n - 0.5) * (g.w - 0.1), 1, 0.028, i % 2 ? 1.5 : 1.34, 0.028, GREEN)
  }
}

/** A row of kerb stones from one point to another, each a little different. */
function kerb(p: Paint, from: Point, to: Point, height: number, seed: number) {
  const [dx, dz] = [to.x - from.x, to.z - from.z]
  const length = Math.hypot(dx, dz)
  const n = Math.max(1, Math.round(length / 3))
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    p.box(from.x + dx * t, -0.02, from.z + dz * t, length / n - 0.012, height + 0.02, 0.16, KERB[(i * 7 + seed) % 3]!, Math.atan2(dz, dx), { low: 0.7 })
  }
}

function drawKerbs(p: Paint) {
  FOOTPATHS.forEach((f, i) => {
    const [x0, x1, z0, z1] = [f.x - f.w / 2, f.x + f.w / 2, f.z - f.d / 2, f.z + f.d / 2 - 0.08]
    kerb(p, { x: x0, z: z1 }, { x: x1, z: z1 }, FOOTPATH_HEIGHT + 0.01, i)
    kerb(p, { x: x0, z: z0 }, { x: x0, z: z1 }, FOOTPATH_HEIGHT + 0.01, i)
    kerb(p, { x: x1, z: z0 }, { x: x1, z: z1 }, FOOTPATH_HEIGHT + 0.01, i)
  })
  LAWN.forEach((a, i) => kerb(p, a, LAWN[(i + 1) % LAWN.length]!, 0.16, i))
  kerb(p, { x: BED.x0, z: BED.z0 }, { x: BED.x1, z: BED.z0 }, 0.2, 1)
  kerb(p, { x: BED.x0, z: BED.z0 }, { x: BED.x0, z: BED.z1 }, 0.2, 2)
  // The drive along our side wall.
  const side = DRIVES[2]!
  kerb(p, { x: side[0]!.x, z: side[0]!.z + 5 }, { x: side[3]!.x, z: side[3]!.z - 4 }, 0.12, 0)
}

function drawRoadMarks(p: Paint, lite: boolean) {
  const line = (x: number, z: number, w: number, d: number, colour: string, y = 0.05) =>
    p.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], colour)
  for (let i = 0; i < 60; i++) line((i - 29.5) * 7.5, ROAD.z, 3, 0.13, i % 4 ? '#d8d5ca' : '#c6c3b9')
  for (const side of [-1, 1]) for (let i = -7; i < 7; i++) line(i * 50 + 25, ROAD.z + side * (ROAD.width / 2 - 0.5), 49.97, 0.12, i % 3 ? '#cfccc2' : '#c2bfb5')
  // Repairs in the surface, here and not in the road pattern, where they would come back every 40 m.
  for (const [x, z, w, d] of [[-93, 34.6, 4, 1.7], [-58, 29, 6, 2.2], [-31, 33.4, 2.4, 1.3], [-12, 28.6, 3.2, 1.6], [19, 34.9, 5, 1.9], [27, 28.4, 2, 1.2], [56, 33.6, 7, 2.4], [83, 29.4, 3.4, 1.5]] as const) {
    line(x, z, w + 0.12, d + 0.12, '#2b2b29', 0.035)
    line(x, z, w, d, '#424240', 0.047)
  }
  // Drain covers beside the kerb.
  for (let x = -100; x < 80; x += 23) {
    if (Math.abs(x - GATE.x) < 7) continue
    line(x, ROAD.z - ROAD.width / 2 + 0.24, 0.8, 0.4, '#55585a', 0.055)
    if (!lite) for (let k = 0; k < 6; k++) line(x - 0.3 + k * 0.12, ROAD.z - ROAD.width / 2 + 0.24, 0.05, 0.3, '#17191a', 0.075)
  }
}

function drawLampsAndPoles(p: Paint, lights: Lights, lite: boolean) {
  const sides = lite ? 5 : 8
  for (const l of LAMPS) {
    const y = FOOTPATH_HEIGHT
    p.box(l.x, y, l.z, 0.34, 0.12, 0.34, CONCRETE)
    p.tube([l.x, y, l.z], [l.x, 7.3, l.z], 0.085, 0.05, sides, STEEL, false, { rough: 0.5 })
    p.tube([l.x, 7.28, l.z], [l.x, 7.62, l.z + 0.9], 0.04, 0.035, 5, STEEL)
    p.tube([l.x, 7.62, l.z + 0.9], [l.x, 7.72, l.z + 1.9], 0.035, 0.035, 5, STEEL)
    p.box(l.x, 7.68, l.z + 2.1, 0.26, 0.1, 0.7, STEEL)
    p.box(l.x, 7.64, l.z + 2.1, 0.2, 0.04, 0.56, '#f4efe2', 0, { under: true, lamp: '#ffe0ae', rough: 0.4 })
    lights.halos.push({ at: [l.x, 7.6, l.z + 2.1], size: 3.6 })
    lights.pools.push({ at: [l.x, 0.085, l.z + 3], u: [9.5, 0, 0], v: [0, 0, -5.4], strength: 0.62 })
    lights.pools.push({ at: [l.x, FOOTPATH_HEIGHT + 0.03, l.z - 0.55], u: [5.5, 0, 0], v: [0, 0, -0.85], strength: 0.35 })
  }
  for (const q of POLES) {
    // Square concrete posts that narrow upwards, as along the real road.
    p.tube([q.x, -0.1, q.z], [q.x, 8.6, q.z], 0.21, 0.12, 4, CONCRETE, false, { low: 0.75 })
    p.box(q.x, 7.95, q.z, 0.09, 0.09, 1.7, '#5e6164', 0, { under: true })
    p.box(q.x, 7.3, q.z, 0.09, 0.09, 1.1, '#5e6164', 0, { under: true })
    for (const s of WIRES) p.tube([q.x, s.y - 0.16, q.z + s.z], [q.x, s.y, q.z + s.z], 0.045, 0.03, 5, '#7a4b3a')
  }
}

const WIRES = [{ y: 8.2, z: -0.78 }, { y: 8.2, z: 0 }, { y: 8.2, z: 0.78 }, { y: 7.55, z: -0.48 }, { y: 7.55, z: 0.48 }]

/** Hanging wires, as pairs of points for thin lines. */
export function wireGeometry(lite: boolean): THREE.BufferGeometry {
  const points: number[] = []
  const steps = lite ? 6 : 12
  POLES.slice(1).forEach((b, i) => {
    const a = POLES[i]!
    WIRES.forEach((w, k) => {
      const sag = 0.75 + ((i * 5 + k * 3) % 4) * 0.12
      const at = (t: number) => [a.x + (b.x - a.x) * t, w.y - 4 * sag * t * (1 - t), a.z + w.z + (b.z - a.z) * t]
      for (let j = 0; j < steps; j++) points.push(...at(j / steps), ...at((j + 1) / steps))
    })
  })
  for (let k = 0; k < RAILWAY.tracks; k++) {
    const z = RAILWAY.z + (k - (RAILWAY.tracks - 1) / 2) * RAILWAY.spacing
    points.push(-400, 5.4, z, 400, 5.4, z)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.computeBoundingSphere()
  return g
}

/** Draws in a vehicle's own directions: l forwards, y up, s to its right. */
function onWheels(v: Vehicle) {
  const h = v.heading
  return (l: number, y: number, s: number): P3 => [v.x + l * h, y + 0.03, v.z + s * h]
}

function wheel(p: Paint, at: (l: number, y: number, s: number) => P3, l: number, s: number, r: number, width: number, sides: number) {
  p.tube(at(l, r, s - width / 2), at(l, r, s + width / 2), r, r, sides, TYRE, true)
  const e = Math.sign(s) * (width / 2 + 0.012)
  p.tube(at(l, r, s + e * 0.9), at(l, r, s + e), r * 0.55, r * 0.5, sides, '#9b9fa2', true, { rough: 0.5 })
}

function drawBus(p: Paint, v: Vehicle, lite: boolean) {
  const at = onWheels(v)
  const half = v.length / 2
  // Cross-section from the sill up, over the roof and down, as [right, up].
  const section: [number, number][] = [[1.2, 0.38], [1.25, 0.6], [1.25, 1.35], [1.21, 2.55], [1.08, 2.88], [0.7, 3.02], [-0.7, 3.02], [-1.08, 2.88], [-1.21, 2.55], [-1.25, 1.35], [-1.25, 0.6], [-1.2, 0.38]]
  const cover = [v.colour, v.colour, '#dcdedb', '#dcdedb', '#dcdedb', '#d2d5d3', '#dcdedb', '#dcdedb', '#dcdedb', v.colour, v.colour]
  for (let i = 0; i < section.length - 1; i++) {
    const [a, b] = [section[i]!, section[i + 1]!]
    p.quad(at(-half, a[1], a[0]), at(half, a[1], a[0]), at(half, b[1], b[0]), at(-half, b[1], b[0]), cover[i]!, { rough: 0.35 })
  }
  for (const e of [1, -1]) {
    // Ends built from level strips, so that the outline follows the rounded roof.
    for (let i = 0; i < 5; i++) {
      const [a, b] = [section[i]!, section[i + 1]!]
      p.quad(at(e * half, a[1], e * a[0]), at(e * half, a[1], -e * a[0]), at(e * half, b[1], -e * b[0]), at(e * half, b[1], e * b[0]), i < 2 ? v.colour : '#dcdedb', { rough: 0.35 })
    }
    const f = e * (half + 0.03)
    p.quad(at(f, 1.4, e * 1.1), at(f, 1.4, -e * 1.1), at(f, e > 0 ? 2.6 : 2.4, -e * 1.05), at(f, e > 0 ? 2.6 : 2.4, e * 1.05), '#20282e', { rough: 0.12 })
    p.quad(at(f, 0.42, e * 1.18), at(f, 0.42, -e * 1.18), at(f, 0.62, -e * 1.18), at(f, 0.62, e * 1.18), '#3b3e41')
    for (const s of [-0.95, 0.95]) p.quad(at(f, 0.78, s + e * 0.14), at(f, 0.78, s - e * 0.14), at(f, 0.96, s - e * 0.14), at(f, 0.96, s + e * 0.14), e > 0 ? '#eceae2' : '#8f2620', { lamp: e > 0 ? '#fff0cf' : '#c02a1c', rough: 0.2 })
  }
  const panes = 7
  for (const s of [1, -1]) {
    for (let i = 0; i < panes; i++) {
      const [l0, l1] = [-half + 0.45 + (i * (v.length - 1.1)) / panes, -half + 0.45 + ((i + 0.9) * (v.length - 1.1)) / panes]
      const [a, b] = s > 0 ? [l0, l1] : [l1, l0]
      p.quad(at(a, 1.5, s * 1.275), at(b, 1.5, s * 1.275), at(b, 2.42, s * 1.24), at(a, 2.42, s * 1.24), '#263038', { rough: 0.12, lamp: '#8a6f45' })
    }
    for (const l of [-half + 2.3, half - 2.2]) wheel(p, at, l, s * 1.12, 0.48, 0.3, lite ? 8 : 14)
  }
}

function drawRickshaw(p: Paint, v: Vehicle, lite: boolean) {
  const at = onWheels(v)
  const box = (l: number, y: number, s: number, lw: number, h: number, sw: number, colour: string, rough = 0.6) => {
    const c = at(l, y, s)
    p.box(c[0], c[1], c[2], lw, h, sw, colour, 0, { under: true, rough })
  }
  box(-0.3, 0.34, 0, 1.9, 0.1, 1, '#4a4d50')
  box(-1.15, 0.44, 0, 0.12, 0.75, 1, v.colour)
  for (const s of [-0.48, 0.48]) box(-0.5, 0.44, s, 1.3, 0.3, 0.05, v.colour)
  // Two benches facing each other, and the driver's seat.
  for (const l of [-0.9, 0.05]) box(l, 0.44, 0, 0.4, 0.34, 0.9, '#6d2f2c')
  box(-1.06, 0.78, 0, 0.08, 0.45, 0.9, '#6d2f2c')
  box(0.55, 0.44, 0, 0.34, 0.3, 0.5, '#2c2d30')
  // Shield with windscreen and lamp.
  const shield = (y0: number, y1: number, l0: number, l1: number, half: number, colour: string, rough: number) => {
    p.quad(at(l0, y0, half), at(l0, y0, -half), at(l1, y1, -half * 0.95), at(l1, y1, half * 0.95), colour, { rough })
    p.quad(at(l0 - 0.03, y0, -half), at(l0 - 0.03, y0, half), at(l1 - 0.03, y1, half * 0.95), at(l1 - 0.03, y1, -half * 0.95), colour, { rough })
  }
  shield(0.45, 1.05, 1.22, 1.08, 0.42, v.colour, 0.5)
  shield(1.08, 1.68, 1.07, 0.92, 0.42, '#5b6a72', 0.15)
  const light = at(1.24, 0.82, 0)
  p.box(light[0], light[1], light[2], 0.06, 0.16, 0.16, '#efece2', 0, { lamp: '#fff0cf', rough: 0.2 })
  for (const l of [-1.15, -0.28, 0.9]) for (const s of [-0.46, 0.46]) p.tube(at(l, 0.42, s), at(l * 0.98, 1.72, s), 0.02, 0.02, 4, '#8f9599')
  box(-0.12, 1.72, 0, 2.3, 0.07, 1.08, v.colour, 0.5)
  box(-0.12, 1.79, 0, 2.05, 0.05, 0.9, v.colour, 0.5)
  const sides = lite ? 7 : 12
  for (const s of [-0.44, 0.44]) wheel(p, at, -0.8, s, 0.24, 0.09, sides)
  wheel(p, at, 1.1, 0.001, 0.24, 0.09, sides)
  p.tube(at(1.1, 0.24, 0.08), at(0.95, 1.1, 0.02), 0.022, 0.022, 4, '#3b3e41')
}

/** Everything along the road except cars and planting. Gives back where its lamps shine. */
export function drawStreet(p: Paint, lite: boolean): Lights {
  const lights: Lights = { halos: [], pools: [] }
  drawWalls(p, lights, lite)
  drawGate(p, lights, lite)
  drawKerbs(p)
  drawRoadMarks(p, lite)
  drawLampsAndPoles(p, lights, lite)
  for (const v of TRAFFIC) {
    if (v.kind === 'bus') drawBus(p, v, lite)
    if (v.kind === 'rickshaw') drawRickshaw(p, v, lite)
  }
  return lights
}

/** Patches of light, lying where the lamps shine. */
export function poolGeometry(pools: Lights['pools']): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const [position, uv, color, index]: number[][] = [[], [], [], []]
  for (const { at, u, v, strength } of pools) {
    const i = position!.length / 3
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      position!.push(at[0] + a * u[0] + b * v[0], at[1] + a * u[1] + b * v[1], at[2] + a * u[2] + b * v[2])
      uv!.push((a + 1) / 2, (b + 1) / 2)
      color!.push(strength, strength * 0.72, strength * 0.4)
    }
    index!.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position!, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color!, 3))
  g.setIndex(index!)
  g.computeBoundingSphere()
  return g
}

/** Halos as points, each with its own size. For the lighter look, which has no bloom. */
export function haloGeometry(halos: Lights['halos']): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(halos.flatMap((h) => h.at), 3))
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(halos.map((h) => h.size), 1))
  g.computeBoundingSphere()
  return g
}

export function haloMaterial(map: THREE.Texture): THREE.PointsMaterial {
  const m = new THREE.PointsMaterial({ map, color: '#ffc27a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float aSize;\nvoid main() {').replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;')
  }
  m.customProgramCacheKey = () => 'halo'
  return m
}

/** White in the middle, nothing at the edge. */
export function softSpot(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [at, a] of [[0, 1], [0.25, 0.62], [0.55, 0.2], [0.8, 0.05], [1, 0]] as const) fade.addColorStop(at, `rgba(255,255,255,${a})`)
  g.fillStyle = fade
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}
