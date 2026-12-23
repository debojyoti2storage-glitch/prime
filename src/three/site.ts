/**
 * The complex around our building, in world metres (road at +z, gate towards -x).
 *
 * Read from the owner's ground-floor site plan (inputs/site-ground-floor-plan.jpg), turned so that
 * the road is at the bottom. On that picture Block 2B is 8 pixels per metre with its centre at
 * (1132, 931). Positions are good to about a metre; angles to a few degrees.
 *
 * The owner numbers the blocks 1 to 7: 1 = "Block-1", 2 = "2A", 3 = "3D (G+VIII)", 4 = "3C",
 * 6 = "2B" (ours). 5 ("3D (G+XI)") and 7 ("Part 3") are on hold and not shown.
 */
import { PLATE_L, PLATE_W } from './layout'
import { HOUSES, PONDS, RAILWAY, RIVER, SHEDS } from './neighbourhood'
import { corners, insidePolygon, seeded, type Point, type Volume } from './plane'

export { corners, insidePolygon, type Point, type Volume }

export interface Block {
  number: number
  floors: number
  centre: Point
  turn: number
  /** Parts of the footprint around the centre, before turning. */
  parts: { x: number; z: number; w: number; d: number }[]
  /** Middle of each shop front, world metres. */
  shops?: (Point & { w: number })[]
}

const at = (px: number, py: number): Point => ({ x: (px - 1132) / 8, z: (py - 931) / 8 })
const span = (left: number, right: number) => ({ x: (left + right) / 2, w: (right - left) / 8 })
const DEG = Math.PI / 180

const shopRow = (left: number, right: number, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const s = span(left + ((right - left) * i) / count, left + ((right - left) * (i + 1)) / count)
    return { ...at(s.x, 1078), w: s.w - 0.5 }
  })

export const BLOCKS: Block[] = [
  {
    number: 1,
    floors: 4,
    centre: at(297, 838),
    turn: -14 * DEG,
    parts: [
      { x: -4, z: 1.2, w: 12, d: 13.4 },
      { x: 5, z: -1, w: 8, d: 17 },
    ],
  },
  {
    number: 2,
    floors: 9,
    centre: at(750, 1014),
    turn: 0,
    // Three towers joined by narrower passages, as drawn.
    parts: [
      { x: -16.2, z: 0, w: 14.6, d: 16 },
      { x: 0, z: 0, w: 13.6, d: 16 },
      { x: 16.1, z: 0, w: 14.6, d: 16 },
      { x: 0, z: -2, w: 30, d: 8 },
    ],
    shops: [...shopRow(562, 647, 3), ...shopRow(696, 803, 4), ...shopRow(849, 937, 3)],
  },
  {
    number: 3,
    floors: 8,
    centre: at(642, 618),
    turn: -35 * DEG,
    // Same H-shaped plan as ours: two wings, a middle and a spine.
    parts: [
      { x: -16.8, z: 0, w: 9, d: 21.2 },
      { x: 16.8, z: 0, w: 8.8, d: 21.2 },
      { x: 0, z: 0, w: 12.9, d: 21.2 },
      { x: 0, z: -0.3, w: 26, d: 8.5 },
    ],
  },
  {
    number: 4,
    floors: 8,
    centre: at(894, 442),
    turn: -35 * DEG,
    // Two long wings joined in the middle.
    parts: [
      { x: -7.3, z: -0.5, w: 8.1, d: 20.6 },
      { x: 7.6, z: 0.3, w: 5.8, d: 22.8 },
      { x: 0.7, z: -0.3, w: 9, d: 9.7 },
    ],
  },
]

export function blockVolumes(b: Block): Volume[] {
  const [cos, sin] = [Math.cos(b.turn), Math.sin(b.turn)]
  return b.parts.map((p) => ({
    cx: b.centre.x + p.x * cos - p.z * sin,
    cz: b.centre.z + p.x * sin + p.z * cos,
    w: p.w,
    d: p.d,
    turn: b.turn,
  }))
}

/** Boundary along New Chord Road. */
export const WALL_Z = at(0, 1131).z
export const WALL_HEIGHT = 2.2

/** Entrance and exit between Block 2 and our building; 10 m wide internal road on the plan. */
export const GATE = { x: at(991, 0).x, width: (1035 - 948) / 8 }
export const PILLAR = { w: 2, d: 1.6, h: 5 }

/** Where the wall along the road stops, past the plot of Block 7. */
export const PLOT_WALL_END = at(1700, 0).x

export const WALLS: { cx: number; cz: number; w: number; d: number; alongRoad: boolean }[] = (() => {
  const right = GATE.x + GATE.width / 2 + PILLAR.w
  const left = GATE.x - GATE.width / 2 - PILLAR.w
  // The street photo shows the wall running on past our building, in front of the plot of Block 7.
  const end = PLOT_WALL_END
  const side = at(1275, 0).x
  const back = at(0, 540).z
  return [
    { cx: (right + end) / 2, cz: WALL_Z, w: end - right, d: 0.25, alongRoad: true },
    // Short on this side, so that the shops of Block 2 stay open to the road.
    { cx: left - 1.25, cz: WALL_Z, w: 2.5, d: 0.25, alongRoad: true },
    { cx: side, cz: (WALL_Z + back) / 2, w: 0.25, d: WALL_Z - back, alongRoad: false },
  ]
})()

const LEAF = 4.6
const OPEN = 1.25
/** The two gate leaves, hung on the pillars and standing open inwards. */
export const GATE_LEAVES: Volume[] = [-1, 1].map((side) => ({
  cx: GATE.x + side * (GATE.width / 2 - 0.1 - (Math.cos(OPEN) * LEAF) / 2),
  cz: WALL_Z - (Math.sin(OPEN) * LEAF) / 2,
  w: LEAF,
  d: 0.1,
  turn: side * OPEN,
}))

/**
 * New Chord Road ("Exide Rd" on the owner's Google map). The site plan gives it 20.115 m in all;
 * the satellite map shows about 10 m of it surfaced, starting 2 m outside the wall.
 */
export const ROAD = { width: 10, z: WALL_Z + 2 + 5 }
/** Uttarpara Road, beside Block 1, from New Chord Road backwards. */
export const SIDE_ROAD = (() => {
  const turn = 10 * DEG
  const length = 190
  const start = at(205, 1131)
  return {
    x: start.x - (Math.sin(turn) * length) / 2,
    z: start.z + 4 - (Math.cos(turn) * length) / 2,
    width: 8,
    length,
    turn,
  }
})()

/** Paved ground of the complex. */
export const PAVING: Point[] = [
  at(240, 1131), at(1275, 1131), at(1275, 540), at(1395, 445), at(1110, 100), at(730, 290), at(330, 535), at(375, 710), at(175, 760),
]
/** "Green zone" on the plan. */
export const LAWN: Point[] = [at(600, 858), at(975, 858), at(998, 835), at(998, 655), at(900, 712)]

/** Internal roads and drive ways: from the main gate, round our building, round Block 2 and along Blocks 3 and 4. */
export const DRIVES: Point[][] = [
  [at(955, 1131), at(1026, 1131), at(1026, 665), at(1002, 665), at(1002, 840), at(978, 864), at(955, 864)],
  [at(1002, 665), at(1272, 665), at(1272, 697), at(1002, 697)],
  [at(1243, 665), at(1272, 665), at(1272, 1112), at(1243, 1112)],
  [at(1002, 1088), at(1272, 1088), at(1272, 1112), at(1002, 1112)],
  [at(410, 1131), at(485, 1131), at(485, 885), at(410, 885)],
  [at(410, 868), at(970, 868), at(970, 896), at(410, 896)],
  [at(410, 1090), at(970, 1090), at(970, 1116), at(410, 1116)],
  [at(410, 898), at(990, 493), at(1018, 533), at(485, 905)],
]

/** Palms inside our wall, two by the gate pillar and a group further on, as in the street photo. */
export const PALMS: (Point & { h: number })[] = (
  [[-9, 9.2], [-5.6, 7], [1.8, 7.8], [4.4, 9.6], [7.2, 8.2]] as const
).map(([x, h]) => ({ x, z: WALL_Z - 1.1, h }))

/** Trees where the satellite map shows green, though not each one, and thicker woods and roadside rows in the distance. */
const planted = (() => {
  const rand = seeded(11)
  const out: (Point & { s: number })[] = []
  for (const [x, z] of [[-52, -13.5], [-41, -14], [-29, -13.5], [-21, -20], [-24, -28], [-36, -20], [-47, -17], [-31, -24]] as const) out.push({ x, z, s: 0.7 })
  // Behind our building, where the map shows large trees.
  for (const [x, z] of [[-6, -50], [6, -54], [17, -47], [0, -67], [14, -64], [-10, -58], [25, -56], [-3, -80], [10, -78]] as const) out.push({ x, z, s: 0.95 })
  for (const [x, z] of [[-34, 59], [-29, 44], [8, 59], [-13, 60]] as const) out.push({ x, z, s: 0.5 })
  const walls = [...HOUSES, ...SHEDS].map((h) => ({ at: h, reach: Math.hypot(h.w, h.d) / 2 + 3, box: corners({ ...h, w: h.w + 3, d: h.d + 3 }) }))
  const tight = [...HOUSES, ...SHEDS].map((h) => ({ at: h, reach: Math.hypot(h.w, h.d) / 2 + 1, box: corners({ ...h, w: h.w + 1.2, d: h.d + 1.2 }) }))
  const blocked = (p: Point, close = false) =>
    insidePolygon(p, PAVING) ||
    (Math.abs(p.x) < PLATE_W / 2 + 12 && Math.abs(p.z) < PLATE_L / 2 + 12) ||
    Math.abs(p.z - ROAD.z) < ROAD.width / 2 + 5 ||
    Math.abs(p.z - RAILWAY.z) < RAILWAY.width / 2 + 3 ||
    // Keep the plot beside us open: it is a building site, and trees there hide the building.
    (p.x > 0 && p.x < 75 && p.z > -25 && p.z < ROAD.z) ||
    (p.z < ROAD.z && offSideRoad(p) < SIDE_ROAD.width / 2 + 4) ||
    [...PONDS, RIVER].some((w) => insidePolygon(p, w)) ||
    (close ? tight : walls).some((w) => Math.hypot(w.at.cx - p.x, w.at.cz - p.z) < w.reach && insidePolygon(p, w.box))
  const scatter = (count: number, x0: number, z0: number, x1: number, z1: number, size = 1) => {
    for (let i = 0; i < count; i++) {
      const p = { x: x0 + rand() * (x1 - x0), z: z0 + rand() * (z1 - z0) }
      const s = (0.65 + rand() * 0.6) * size
      if (!blocked(p)) out.push({ ...p, s })
    }
  }
  scatter(26, 14, -95, 120, 18) // green land beside and behind us
  scatter(60, -98, 62, 98, 79, 0.6) // between the low houses across the road
  scatter(30, 60, 101, 232, 128) // edge of the meadow beyond the railway
  scatter(26, 20, 130, 230, 300)
  scatter(150, -430, 101, 430, 330, 0.85) // between the houses beyond the railway
  scatter(50, -430, -330, -200, -170, 1.3) // park towards the river
  scatter(30, -340, -90, -130, 80)
  scatter(16, -110, -170, 60, -100)

  const woods: (Point & { s: number })[] = []
  const plant = (x: number, z: number, s: number) => {
    if (!blocked({ x, z })) woods.push({ x, z, s })
  }
  // Clumps, thick in the middle: scattered single trees look like dots from the air.
  const clumps = (count: number, x0: number, z0: number, x1: number, z1: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const [cx, cz] = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)]
      const n = 6 + Math.floor(rand() * 9)
      for (let k = 0; k < n; k++) {
        const [a, r] = [rand() * Math.PI * 2, rand() * spread]
        plant(cx + Math.cos(a) * r * 1.5, cz + Math.sin(a) * r, 0.75 + rand() * 0.75)
      }
    }
  }
  clumps(16, 78, -80, 330, 14, 13)
  // The thick green belt round the open plot and behind the complex.
  clumps(10, 34, -104, 84, -34, 8)
  clumps(10, 80, -30, 124, 14, 8)
  clumps(12, 110, -40, 260, 16, 12)
  clumps(18, 60, -330, 420, -110, 18)
  clumps(12, -190, -210, 40, -112, 14)
  clumps(14, -430, -260, -200, -60, 18)
  clumps(12, 90, 100, 430, 330, 16)
  clumps(12, -430, 100, -60, 330, 12)
  // Yard trees in the gaps between the houses, their crowns over the roofs.
  for (const [count, x0, z0, x1, z1] of [[260, -190, 100, 62, 190], [260, -340, -82, -134, 80], [90, -98, 62, 98, 80]] as const)
    for (let i = 0; i < count; i++) {
      const p = { x: x0 + rand() * (x1 - x0), z: z0 + rand() * (z1 - z0) }
      if (!blocked(p, true)) woods.push({ ...p, s: 0.55 + rand() * 0.45 })
    }
  for (let x = -430; x < 430; x += 8 + rand() * 9)
    if (Math.abs(x) > 100) for (const z of [ROAD.z - 11 - rand() * 3, ROAD.z + 11 + rand() * 3]) if (rand() < 0.72) plant(x, z, 0.7 + rand() * 0.4)
  return { trees: out, woods }
})()
export const TREES = planted.trees
export const WOODS = planted.woods

/** Distance of a point from the middle of Uttarpara Road. */
export function offSideRoad(p: Point): number {
  return Math.abs((p.x - SIDE_ROAD.x) * Math.cos(SIDE_ROAD.turn) - (p.z - SIDE_ROAD.z) * Math.sin(SIDE_ROAD.turn))
}
