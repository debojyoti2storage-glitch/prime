/** What stands and drives along New Chord Road, world metres. The road itself comes from site.ts. */
import { GATE, ROAD, WALL_Z } from './site'
import type { Point } from './plane'

const KERB = ROAD.z - ROAD.width / 2
const path = (from: number, to: number) => ({ x: (from + to) / 2, z: (WALL_Z + 0.05 + KERB) / 2, w: to - from, d: KERB - WALL_Z - 0.05 })

/** Raised footpath between the wall and the road, open at Uttarpara Road, the drive beside the shops and the gate. */
export const FOOTPATHS = [path(-108, -91), path(-80, GATE.x - GATE.width / 2 - 0.4), path(GATE.x + GATE.width / 2 + 0.4, 78)]
export const FOOTPATH_HEIGHT = 0.15
/** Paved strip on the far side, level with the road. */
export const SHOULDER = { x: 0, z: KERB + ROAD.width + 1.15, w: 320, d: 2.1 }

/** Planted strip inside the wall, in front of our building. */
export const BED = { x0: GATE.x + GATE.width / 2 + 2.3, x1: 17.4, z0: WALL_Z - 2.2, z1: WALL_Z - 0.2 }

export const LAMPS: Point[] = [-98, -70, -42, -7, 21, 49, 76].map((x) => ({ x, z: KERB - 0.45 }))
export const POLES: Point[] = Array.from({ length: 11 }, (_, i) => ({ x: 24 + (i - 6) * 34, z: KERB + ROAD.width + 0.9 }))

export interface Vehicle extends Point {
  kind: 'car' | 'bus' | 'rickshaw'
  /** 1 = towards +x, -1 = towards -x. */
  heading: 1 | -1
  length: number
  colour: string
  body?: 0 | 1 | 2
  parked?: boolean
}
const car = (x: number, heading: 1 | -1, colour: string, body: 0 | 1 | 2): Vehicle => ({ kind: 'car', x, z: ROAD.z - heading * 2.35, heading, length: 4.4, colour, body })

/** India drives on the left. */
export const TRAFFIC: Vehicle[] = [
  car(-61, 1, '#d9dbdc', 0),
  car(3, 1, '#8c2f2b', 1),
  car(39, -1, '#e8e8e4', 2),
  car(63, 1, '#5d6a78', 0),
  car(-88, -1, '#36495f', 1),
  { kind: 'bus', x: -40, z: ROAD.z + 2.4, heading: -1, length: 10.6, colour: '#3f6f86' },
  { kind: 'rickshaw', x: -20, z: ROAD.z + 2.9, heading: -1, length: 2.8, colour: '#2f6b52' },
  { kind: 'rickshaw', x: 12.5, z: KERB + 0.85, heading: 1, length: 2.8, colour: '#a8483a', parked: true },
]
