// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { corners, insidePolygon, type Point, type Volume } from './plane'

export { corners, insidePolygon, type Point, type Volume }

export interface Block {
  number: number
  floors: number
  centre: Point
  turn: number
  parts: { x: number; z: number; w: number; d: number;  blindBack?: boolean }[]
  shops?: (Point & { w: number })[]
  base?: number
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
    parts: [
      { x: -16.8, z: 0, w: 9, d: 21.2 },
      { x: 16.8, z: 0, w: 8.8, d: 21.2 },
      { x: 0, z: 0, w: 12.9, d: 21.2 },
      { x: -22.65, z: 6.1, w: 2.9, d: 8.4, blindBack: true },
      { x: 22.5, z: 6.1, w: 2.7, d: 8.4, blindBack: true },
      { x: 0, z: -0.3, w: 26, d: 8.5 },
    ],
  },
  {
    number: 4,
    floors: 8,
    centre: at(894, 442),
    turn: -35 * DEG,
    parts: [
      { x: -7.3, z: -0.5, w: 8.1, d: 20.6 },
      { x: 7.6, z: 0.3, w: 5.8, d: 22.8 },
      { x: -12.9, z: 6.05, w: 3.3, d: 7.5, blindBack: true },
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

export const WALL_Z = at(0, 1131).z
export const WALL_HEIGHT = 2.2

export const GATE = { x: at(991, 0).x, width: (1035 - 948) / 8 }
export const PILLAR = { w: 2, d: 1.6, h: 5 }

export const PLOT_WALL_END = at(1275, 0).x

const at7 = ([px, py]: readonly [number, number]): Point => ({ x: PLOT_WALL_END + 1.2 + (px - 188) / 11.2, z: WALL_Z - (1045 - py) / 11.2 })
export const PLOT7: Point[] = ([[188, 1045], [1318, 1045], [1160, 905], [1040, 815], [697, 490], [655, 460], [345, 40], [188, 160]] as const).map(at7)
export const MALL: Point[] = (
  [
    [266, 972], [1013, 972], [1013, 912], [950, 912], [950, 857], [893, 857], [893, 798], [834, 798], [834, 745], [782, 745], [782, 697], [755, 673],
    [733, 673], [693, 617], [655, 605], [655, 572], [645, 566], [606, 566], [606, 537], [565, 497], [540, 497], [540, 432], [490, 432], [490, 365], [432, 288],
    [375, 288], [375, 237], [266, 237],
  ] as const
).map(at7)
export const MALL_TOP = 27
export const TOWER: Block = {
  number: 7,
  floors: 7,
  base: MALL_TOP,
  centre: { x: 38.6, z: -5.8 },
  turn: 0,
  parts: [
    { x: 0, z: 17.9, w: 23.3, d: 11 },
    { x: 0, z: -1.7, w: 23.3, d: 14 },
    { x: 0, z: -19.5, w: 23.3, d: 8.4 },
    { x: 0, z: -0.5, w: 9, d: 36 },
  ],
}

export const PAVING: Point[] = [
  at(240, 1131), at(1275, 1131), at(1275, 540), at(1395, 445), at(1110, 100), at(730, 290), at(330, 535), at(375, 710), at(175, 760),
]
export const BOUNDARY: Point[] = [PAVING[0]!, ...PLOT7.slice(1, 7), ...PAVING.slice(4)]
export const fromEdge = (p: Point) =>
  Math.min(
    ...BOUNDARY.map((a, i) => {
      const b = BOUNDARY[(i + 1) % BOUNDARY.length]!
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)))
      return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz)
    }),
  )
export const OPENINGS = [{ x: -85.6, w: 9.4 }, { x: 22.3, w: 6 }]
export const POST = 0.8

export interface Wall {
  a: Point
  b: Point
  alongRoad: boolean
  low?: boolean
}
export const WALLS: Wall[] = (() => {
  const [first, last] = [BOUNDARY[0]!.x, BOUNDARY[1]!.x]
  const [side, drive] = OPENINGS.map((o) => ({ from: o.x - o.w / 2 - POST, to: o.x + o.w / 2 + POST })) as [{ from: number; to: number }, { from: number; to: number }]
  const pillar = GATE.width / 2 + PILLAR.w
  const road = (from: number, to: number, low = false): Wall => ({ a: { x: from, z: WALL_Z }, b: { x: to, z: WALL_Z }, alongRoad: true, low })
  return [
    road(first, side.from),
    road(side.to, BLOCKS[1]!.centre.x - 3, true),
    road(BLOCKS[1]!.centre.x + 3, GATE.x - pillar, true),
    road(GATE.x + pillar, drive.from),
    road(drive.to, 48.8, true),
    road(64.8, MALL[1]!.x, true),
    road(MALL[1]!.x, last),
    ...BOUNDARY.slice(1).map((a, i): Wall => ({ a, b: BOUNDARY[(i + 2) % BOUNDARY.length]!, alongRoad: false })),
  ]
})()

export const SUBSTATION = { cx: -101, cz: 13.6, w: 17, d: 17.5, turn: 0 }

export const PLAYGROUND: Point[] = [{ x: -98, z: 40 }, { x: -37, z: 40 }, { x: -37, z: 61 }, { x: -97, z: 61.5 }]

const LEAF = 4.2
const OPEN = 1.25
export const GATE_LEAVES: Volume[] = [-1, 1].map((side) => ({
  cx: GATE.x + side * (GATE.width / 2 - 0.1 - (Math.cos(OPEN) * LEAF) / 2),
  cz: WALL_Z - (Math.sin(OPEN) * LEAF) / 2,
  w: LEAF,
  d: 0.1,
  turn: side * OPEN,
}))

export const ROAD = { width: 10, z: WALL_Z + 2 + 5 }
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

export const LAWN: Point[] = [{ x: -68.6, z: -8.9 }, { x: -19.9, z: -8.9 }, { x: -16.8, z: -12 }, { x: -16.8, z: -47.3 }, { x: -68.6, z: -11.15 }]

const BACK_WALL = [at(330, 535), at(730, 290), at(1110, 100)] as const
const inward = (i: number) => {
  const [a, b] = [BACK_WALL[i]!, BACK_WALL[i + 1]!]
  const long = Math.hypot(b.x - a.x, b.z - a.z)
  return { a, long, u: { x: (b.x - a.x) / long, z: (b.z - a.z) / long } }
}
const fromWall = (i: number, s: number, out: number): Point => {
  const { a, u } = inward(i)
  return { x: a.x + u.x * s - u.z * out, z: a.z + u.z * s + u.x * out }
}
export const CAR_SHEDS: Volume[] = [0, 1].map((i) => {
  const { long, u } = inward(i)
  const mid = fromWall(i, long / 2 + (i ? -0.4 : 0.4), 3)
  return { cx: mid.x, cz: mid.z, w: long - 1, d: 5.2, turn: Math.atan2(u.z, u.x) }
})
const backRoad = (out: number) => [fromWall(0, 3, out), fromWall(1, 0, out), fromWall(1, inward(1).long - 3, out)]

export const DRIVES: Point[][] = [
  [at(955, 1131), at(1026, 1131), at(1026, 665), at(1002, 665), at(1002, 840), at(978, 864), at(955, 864)],
  [at(1002, 665), at(1272, 665), at(1272, 697), at(1002, 697)],
  [at(1243, 665), at(1272, 665), at(1272, 1112), at(1243, 1112)],
  [at(1002, 1088), at(1272, 1088), at(1272, 1112), at(1002, 1112)],
  [at(410, 1131), at(485, 1131), at(485, 885), at(410, 885)],
  [at(410, 868), at(970, 868), at(970, 896), at(410, 896)],
  [at(410, 1090), at(970, 1090), at(970, 1116), at(410, 1116)],
  [at(410, 898), at(990, 493), at(1018, 533), at(485, 905)],
  [...backRoad(6), ...backRoad(11.5).reverse()],
  [{ x: -90.25, z: -5 }, { x: -84.25, z: -5 }, at(436, 640), at(388, 640)],
  (
    [[-93, -36.3], [-93.9, -41.2], [-94.6, -46], [-90, -46], [-83, -48.5], [-82, -47.4], [-84.6, -45], [-86.4, -42.3], [-87.1, -39.3], [-87, -36.3]] as const
  ).map(([x, z]) => ({ x, z })),
  ([[-85.4, -19], [-84.6, -15.4], [-82.6, -12.9], [-79.4, -11.4], [-82, -7], [-86, -7]] as const).map(([x, z]) => ({ x, z })),
]

export const APRONS: Point[][] = ([[GATE.x, GATE.width + 0.9], [-85.5, 11.1]] as const).map(([x, w]) => corners({ cx: x, cz: WALL_Z + 1, w, d: 2.1, turn: 0 }))

export const BAY_SIZE = { w: 2.6, l: 4.9 }
const behind2 = (i: number) => -76.5 + i * BAY_SIZE.w
export const GANGWAYS: Point[] = [8, 14].map((i) => ({ x: behind2(i), z: -2 }))
export const BAY_BEDS: Point[] = [4, 11].map((i) => ({ x: behind2(i), z: -2 }))
export const OPEN_BAYS: (Point & { turn: number })[] = [
  ...Array.from({ length: 19 }, (_, i) => i).filter((i) => ![4, 8, 11, 14].includes(i)).map((i) => ({ x: behind2(i), z: -2, turn: Math.PI / 2 })),
  ...[-17.4, -20, -22.6, -25.2].map((z) => ({ x: -94 + (z + 21) * 0.085, z, turn: 0.085 })),
]
export const PARKING: Point[][] = OPEN_BAYS.map((b) => corners({ cx: b.x, cz: b.z, w: BAY_SIZE.l, d: BAY_SIZE.w + 0.05, turn: b.turn }))

export const ISLE = { x: -85.9, z: -9.2, r: 1.6 }

export const PALMS: (Point & { h: number })[] = (
  [[-9, 9.2], [-5.6, 7], [1.8, 7.8], [4.4, 9.6], [7.2, 8.2]] as const
).map(([x, h]) => ({ x, z: WALL_Z - 1.1, h }))

export function offSideRoad(p: Point): number {
  return Math.abs((p.x - SIDE_ROAD.x) * Math.cos(SIDE_ROAD.turn) - (p.z - SIDE_ROAD.z) * Math.sin(SIDE_ROAD.turn))
}
