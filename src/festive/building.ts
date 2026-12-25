/** Where the lights hang on the outside of the building, in world metres. */
import { BUILDING_HEIGHT, elevation, repeatOnFlats, slabParts } from '../three/layout'
import { outlines } from '../three/roofOutline'
import { PARAPET } from '../three/roofParts'
import { GATE, PALMS, PILLAR, PLOT_WALL_END, WALL_HEIGHT, WALL_Z } from '../three/site'

export type Spot = [x: number, y: number, z: number]

/** Lights along a line that hangs down by `sag` in the middle. */
export function swag(from: Spot, to: Spot, sag: number, step: number): Spot[] {
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / step))
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n
    return [0, 1, 2].map((k) => from[k]! + (to[k]! - from[k]!) * t - (k === 1 ? sag * 4 * t * (1 - t) : 0)) as Spot
  })
}

/** The big tree stands in the middle of the gateway, towards the road: cars pass on both sides. */
export const GATE_TREE = { x: GATE.x, z: WALL_Z + 0.85, r: 1.65, h: 7.2 }
/** Middles of the two gate pillars. */
export const PILLARS = [-1, 1].map((side) => GATE.x + side * (GATE.width / 2 + PILLAR.w / 2))

/** Lights wound round the palms inside the wall. */
export const palmLights = (): Spot[] => PALMS.flatMap(({ x, z, h }) => Array.from({ length: 64 }, (_, i): Spot => {
  const [y, a] = [0.5 + (h * 0.76 * i) / 64, i * 0.62]
  return [x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3]
}))

/** Garland places along the road wall in front of our building, post by post, and the bow over the gate. */
export function streetLine() {
  const from = GATE.x + GATE.width / 2 + PILLAR.w
  const to = Math.min(PLOT_WALL_END, 21)
  const n = Math.round((to - from) / 3)
  const y = WALL_HEIGHT + 0.12
  const wall = Array.from({ length: n }, (_, i) => {
    const at = (k: number): Spot => [from + ((to - from) * k) / n, y, WALL_Z + 0.24]
    return { from: at(i), to: at(i + 1) }
  })
  const [a, b] = PILLARS as [number, number]
  const top = PILLAR.h + 0.3
  const arch = Array.from({ length: 15 }, (_, i): Spot => {
    const t = (i / 14) * Math.PI
    return [(a + b) / 2 - (Math.cos(t) * (b - a)) / 2, top + Math.sin(t) * 4.9, WALL_Z]
  })
  return { wall, arch }
}

export function buildingLights() {
  const balconies = repeatOnFlats((type) => type.balconies.map(({ x, z, w, d }) => ({ x, z, w, d, bottom: 1.1, height: 0.1 }))).flatMap(({ box, floor }) => {
    const y = elevation(floor) + 1.1
    const runX = box.w > box.d
    const long = runX ? box.w : box.d
    return [0, 1, 2].flatMap((i) => {
      const at = (t: number): Spot => (runX ? [box.cx + (t - 0.5) * long, y, box.cz] : [box.cx, y, box.cz + (t - 0.5) * long])
      return swag(at(i / 3), at((i + 1) / 3), 0.32, 0.24)
    })
  })
  // Longest line first: the outside edge. The others go round the shafts.
  const [edge] = outlines(slabParts).sort((a, b) => b.length - a.length)
  const top = BUILDING_HEIGHT + PARAPET
  const roof: Spot[] = []
  const drops: Spot[] = []
  edge!.forEach(([x, z], i) => {
    const [nx, nz] = edge![(i + 1) % edge!.length]!
    const n = Math.max(1, Math.round(Math.hypot(nx - x, nz - z) / 3))
    for (let k = 0; k < n; k++) {
      const at = (t: number): Spot => [x + (nx - x) * t, top, z + (nz - z) * t]
      roof.push(...swag(at(k / n), at((k + 1) / n), 0.35, 0.4))
    }
    const [px, pz] = edge!.at(i - 1)!
    // Outer corners only: inner ones lie in the shade of the wings.
    const outer = (x - px) * (nz - z) - (z - pz) * (nx - x) > 0
    if (outer && Math.hypot(nx - x, nz - z) > 1.2 && Math.hypot(x - px, z - pz) > 1.2) {
      const [ox, oz] = [Math.sign(x - nx) + Math.sign(x - px), Math.sign(z - nz) + Math.sign(z - pz)]
      for (let y = elevation(1); y < top; y += 0.5) drops.push([x + ox * 0.1, y, z + oz * 0.1])
    }
  })
  return { balconies, roof, drops }
}

/** Garland places on every balcony rail: ends, and the way the balcony looks. */
export const balconyGarlands = () => repeatOnFlats((type) => type.balconies.map(({ x, z, w, d }) => ({ x, z, w, d, bottom: 1.02, height: 0.1 }))).map(({ box, floor }) => {
  const y = elevation(floor) + 1.02
  const runX = box.w > box.d
  const out = runX ? { x: 0, z: Math.sign(box.cz) } : { x: Math.sign(box.cx), z: 0 }
  const [mx, mz] = [box.cx + out.x * 0.1, box.cz + out.z * 0.1]
  const at = (t: number): Spot => (runX ? [mx + t * box.w, y, mz] : [mx, y, mz + t * box.d])
  return { ends: [at(-0.49), at(0), at(0.49)] as [Spot, Spot, Spot], out }
})
