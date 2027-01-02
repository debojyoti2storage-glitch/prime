// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { GATE, ROAD, WALL_Z } from './site'
import type { Point } from './plane'

export const KERB_Z = ROAD.z - ROAD.width / 2
const path = (from: number, to: number) => ({ x: (from + to) / 2, z: (WALL_Z + 0.05 + KERB_Z) / 2, w: to - from, d: KERB_Z - WALL_Z - 0.05 })

export const FOOTPATHS = [path(-108, -91), path(-80, GATE.x - GATE.width / 2 - 0.4), path(GATE.x + GATE.width / 2 + 0.4, 19), path(25.6, 119)]
export const FOOTPATH_HEIGHT = 0.15
export const SHOULDER = { x: 0, z: KERB_Z + ROAD.width + 1.15, w: 320, d: 2.1 }

export const BED = { x0: GATE.x + GATE.width / 2 + 2.3, x1: 17.4, z0: WALL_Z - 2.2, z1: WALL_Z - 0.2 }

export const LAMPS: Point[] = [-98, -70, -42, -7, 17, 46, 76, 104].map((x) => ({ x, z: KERB_Z - 0.45 }))
export const POLES: Point[] = Array.from({ length: 11 }, (_, i) => ({ x: 24 + (i - 6) * 34, z: KERB_Z + ROAD.width + 0.9 }))

export interface Vehicle extends Point {
  kind: 'car' | 'bus' | 'rickshaw'
  heading: 1 | -1
  length: number
  colour: string
  body?: 0 | 1 | 2
  parked?: boolean
}
const car = (x: number, heading: 1 | -1, colour: string, body: 0 | 1 | 2): Vehicle => ({ kind: 'car', x, z: ROAD.z - heading * 2.35, heading, length: 4.4, colour, body })

export const TRAFFIC: Vehicle[] = [
  car(-61, 1, '#d9dbdc', 0),
  car(3, 1, '#8c2f2b', 1),
  car(39, -1, '#e8e8e4', 2),
  car(63, 1, '#5d6a78', 0),
  car(-88, -1, '#36495f', 1),
  { kind: 'bus', x: -40, z: ROAD.z + 2.4, heading: -1, length: 10.6, colour: '#3f6f86' },
  { kind: 'rickshaw', x: -20, z: ROAD.z + 2.9, heading: -1, length: 2.8, colour: '#2f6b52' },
  { kind: 'rickshaw', x: 12.5, z: KERB_Z + 0.85, heading: 1, length: 2.8, colour: '#a8483a', parked: true },
]
