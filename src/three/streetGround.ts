/** Pieces of ground as meshes, and the plain shadows of far houses and trees, which the shadow map does not reach. */
import * as THREE from 'three'
import type { GroundKind } from './groundTextures'
import { FIELD, HOUSES, PONDS, RAILWAY, RIVER, RUBBLE, SHEDS } from './neighbourhood'
import { corners, type Point } from './plane'
import { DRIVES, GATE, LAWN, PAVING, ROAD, SIDE_ROAD, WALL_Z } from './site'
import { BED, FOOTPATHS, FOOTPATH_HEIGHT, SHOULDER } from './streetLayout'
import type { Tree } from './treesLayout'

/** Outline and height. The heights keep layers a few centimetres apart, or they would flicker from far away. */
type Piece = [Point[], number]
const area = (x: number, z: number, w: number, d: number): Point[] => corners({ cx: x, cz: z, w, d, turn: 0 })

export const PIECES: Record<GroundKind | 'land' | 'water', Piece[]> = {
  land: [[area(0, 0, 2400, 2400), -0.2]],
  // The meadows and the green plot are part of the open land: an outline of their own would show as a straight line.
  grass: [[LAWN, 0.07], [area((BED.x0 + BED.x1) / 2, (BED.z0 + BED.z1) / 2, BED.x1 - BED.x0, BED.z1 - BED.z0), 0.1]],
  // Bare yards round the houses, trodden and swept.
  earth: [...HOUSES.map((h): Piece => [corners({ ...h, w: h.w + 3.6, d: h.d + 4.4, turn: h.turn * 1.6 }), -0.15]), [FIELD, -0.16], [RUBBLE, -0.16], [area(0, ROAD.z, 1000, ROAD.width + 5), -0.07]],
  water: [...PONDS, RIVER].map((p): Piece => [p, -0.14]),
  track: [[area(0, RAILWAY.z, 1000, RAILWAY.width), -0.1]],
  paver: [[PAVING, 0], [area(SHOULDER.x, SHOULDER.z, SHOULDER.w, SHOULDER.d), 0.02], ...FOOTPATHS.map((f): Piece => [area(f.x, f.z, f.w, f.d), FOOTPATH_HEIGHT])],
  // The aprons bridge the gap between the internal roads and New Chord Road.
  asphalt: [
    ...DRIVES.map((p): Piece => [p, 0.05]),
    ...[[GATE.x, GATE.width], [-85.6, 9.4]].map(([x, w]): Piece => [area(x!, WALL_Z + 1, w!, 2.1), 0.045]),
    [corners({ cx: SIDE_ROAD.x, cz: SIDE_ROAD.z, w: SIDE_ROAD.width, d: SIDE_ROAD.length, turn: -SIDE_ROAD.turn }), -0.03],
  ],
  road: [[area(0, ROAD.z, 1000, ROAD.width), 0.02]],
}

/** The pattern is laid in metres; on roads it is centred on the middle line. */
export function groundGeometry(kind: keyof typeof PIECES): THREE.BufferGeometry {
  const middle = kind === 'road' ? ROAD.z : kind === 'track' ? RAILWAY.z : 0
  const g = new THREE.BufferGeometry()
  const [position, normal, uv, index]: number[][] = [[], [], [], []]
  for (const [outline, y] of PIECES[kind]) {
    const start = position!.length / 3
    const flat = outline.map((p) => new THREE.Vector2(p.x, -p.z))
    if (THREE.ShapeUtils.isClockWise(flat)) flat.reverse()
    for (const p of flat) {
      position!.push(p.x, y, -p.y)
      normal!.push(0, 1, 0)
      uv!.push(p.x, p.y + middle)
    }
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) index!.push(...t.map((i) => start + i))
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position!, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal!, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2))
  g.setIndex(index!)
  g.computeBoundingSphere()
  return g
}

/** Smallest outline round a set of points, anticlockwise seen from above. */
export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z)
  const turn = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x)
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2]!, out[out.length - 1]!, p) >= 0) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

const SHADE_Y = -0.05

/** `sun` points towards the sun. Drawn with a soft round spot: houses use only its solid middle. */
export function shadeGeometry(trees: Tree[], sun: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const [position, uv, index]: number[][] = [[], [], []]
  // A very low sun would throw shadows across the whole map.
  const reach = Math.min(2.2, 1 / Math.max(0.05, sun[1]))
  const [dx, dz] = [-sun[0] * reach, -sun[2] * reach]
  for (const h of [...HOUSES, ...SHEDS]) {
    const foot = corners(h)
    const outline = hull([...foot, ...foot.map((p) => ({ x: p.x + dx * h.h, z: p.z + dz * h.h }))])
    const start = position!.length / 3
    for (const p of outline) {
      position!.push(p.x, SHADE_Y, p.z)
      uv!.push(0.5, 0.5)
    }
    for (let i = 2; i < outline.length; i++) index!.push(start, start + i - 1, start + i)
  }
  const flat = Math.hypot(dx, dz) || 1
  const [ux, uz] = [dx / flat, dz / flat]
  for (const t of trees) {
    // A long oval, from the foot of the tree to the end of its shadow.
    const long = (3 + flat * 2.4) * t.s
    const wide = 3.4 * t.s
    const [cx, cz] = [t.x + dx * 3.9 * t.s, t.z + dz * 3.9 * t.s]
    const start = position!.length / 3
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      position!.push(cx + ux * a * long - uz * b * wide, SHADE_Y + 0.02, cz + uz * a * long + ux * b * wide)
      uv!.push((a + 1) / 2, (b + 1) / 2)
    }
    index!.push(start, start + 2, start + 1, start, start + 3, start + 2)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position!, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2))
  g.setIndex(index!)
  g.computeBoundingSphere()
  return g
}
