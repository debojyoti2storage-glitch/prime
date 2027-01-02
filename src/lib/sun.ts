// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { getSlot, getType, project, units } from '../data'
import type { Unit } from '../data/schema'
import { BUILDING_HEIGHT, PLATE_L, PLATE_W, coreBoxes, elevation, flatParts, rectToWorld, shadeBoxes, type WorldBox } from '../three/layout'
import { BLOCKS, MALL, MALL_TOP, TOWER, blockVolumes, corners, type Point } from '../three/site'
import { bearingToWorld } from './compass'
import { roomRect, transformRect } from './geometry'
import { CEILING, wallParts } from './interior'

const RAD = Math.PI / 180
const LATITUDE = 22.8374
const LONGITUDE = 88.3853

export const SEASONS = {
  summer: 135,
  winter: 355,
} as const
export type Season = keyof typeof SEASONS

export function sunAt(day: number, minutes: number): { bearing: number; altitude: number } {
  const g = ((2 * Math.PI) / 365) * (day - 1 + (minutes / 60 - 12) / 24)
  const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const tilt = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const hour = ((minutes + equation + 4 * (LONGITUDE - 82.5)) / 4 - 180) * RAD
  const lat = LATITUDE * RAD
  const up = Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(tilt) * Math.cos(hour)
  const east = -Math.cos(tilt) * Math.sin(hour)
  const north = Math.cos(lat) * Math.sin(tilt) - Math.sin(lat) * Math.cos(tilt) * Math.cos(hour)
  return { bearing: (Math.atan2(east, north) / RAD + 360) % 360, altitude: Math.asin(up) / RAD }
}

type Box = [number, number, number, number, number, number]
const box = (b: WorldBox, y0: number, y1: number): Box => [b.cx - b.w / 2, b.cx + b.w / 2, y0, y1, b.cz - b.d / 2, b.cz + b.d / 2]

function solidsOf(unit: Unit) {
  const slot = getSlot(unit.position)
  const type = getType(unit.type)
  const own = units.indexOf(unit)
  const floor = elevation(unit.floor)
  const roof = BUILDING_HEIGHT - floor
  const boxes: Box[] = [
    ...wallParts(type).map((p) => box(rectToWorld(transformRect(slot, roomRect(p))), p.y0, p.y1)),
    ...shadeBoxes.filter((s) => s.unitId === unit.id).map((s) => box(s.box, s.bottom, s.bottom + s.height)),
    ...type.massing.map((m) => box(rectToWorld(transformRect(slot, roomRect(m))), CEILING, roof)),
    ...flatParts.filter((p) => units[p.unit]!.floor === unit.floor && p.unit !== own).map((p) => box(p.box, -floor, roof)),
    ...coreBoxes.map((c) => box(c.box, -floor, roof)),
  ]
  const far: { outline: Point[]; top: number }[] = [
    ...BLOCKS.flatMap((b) => blockVolumes(b).map((v) => ({ outline: corners(v), top: elevation(b.floors + 1) - floor }))),
    { outline: MALL, top: MALL_TOP - floor },
    ...blockVolumes(TOWER).map((v) => ({ outline: corners(v), top: MALL_TOP + TOWER.floors * project.building.floorToFloor - floor })),
  ].filter((f) => f.top > 0)
  return { boxes, far }
}
type Solids = ReturnType<typeof solidsOf>

const cache = new Map<string, Solids>()
function solids(unit: Unit): Solids {
  const known = units.find((u) => u.id === unit.id)!
  let found = cache.get(known.id)
  if (!found) cache.set(known.id, (found = solidsOf(known)))
  return found
}

type Ray = [number, number, number]

function hits(b: Box, x: number, y: number, z: number, [dx, dy, dz]: Ray): boolean {
  let near = 1e-4
  let end = 1e6
  for (const [from, step, low, high] of [[x, dx, b[0], b[1]], [y, dy, b[2], b[3]], [z, dz, b[4], b[5]]] as const) {
    if (Math.abs(step) < 1e-9) {
      if (from <= low || from >= high) return false
      continue
    }
    const a = (low - from) / step
    const c = (high - from) / step
    near = Math.max(near, Math.min(a, c))
    end = Math.min(end, Math.max(a, c))
    if (near >= end) return false
  }
  return true
}

function behind({ outline, top }: Solids['far'][number], x: number, y: number, z: number, [dx, dy, dz]: Ray): boolean {
  return outline.some((a, i) => {
    const b = outline[(i + 1) % outline.length]!
    const [ex, ez] = [b.x - a.x, b.z - a.z]
    const det = dx * ez - dz * ex
    if (Math.abs(det) < 1e-9) return false
    const far = ((a.x - x) * ez - (a.z - z) * ex) / det
    const along = ((a.x - x) * dz - (a.z - z) * dx) / det
    return far > 0 && along >= 0 && along <= 1 && y + far * dy < top
  })
}

export const LEVELS = [0.05, 0.7, 1.4]

export interface Lit {
  room: string
  level: number
  x: number
  z: number
}

export function sunlit(unit: Unit, day: number, minutes: number, cell: number): Lit[] {
  const { bearing, altitude } = sunAt(day, minutes)
  if (altitude < 3) return []
  const [sx, sz] = bearingToWorld(bearing, project.orientation.roadBearing)
  const flat = Math.cos(altitude * RAD)
  const ray: Ray = [sx * flat, Math.sin(altitude * RAD), sz * flat]
  const { boxes, far } = solids(unit)
  const slot = getSlot(unit.position)
  const out: Lit[] = []
  for (const r of getType(unit.type).rooms) {
    const w = rectToWorld(transformRect(slot, roomRect(r)))
    const [cols, rows] = [Math.floor(w.w / cell), Math.floor(w.d / cell)]
    const [x0, z0] = [w.cx - (cols * cell) / 2, w.cz - (rows * cell) / 2]
    const [top, low] = [LEVELS.at(-1)!, LEVELS[0]!]
    const near = boxes.filter((b) => hits([b[0] - w.w / 2, b[1] + w.w / 2, b[2] - (top - low) / 2, b[3] + (top - low) / 2, b[4] - w.d / 2, b[5] + w.d / 2], w.cx, (top + low) / 2, w.cz, ray))
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        for (const [level, y] of LEVELS.entries()) {
          const [x, z] = [x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell]
          if (near.some((b) => hits(b, x, y, z, ray)) || far.some((f) => behind(f, x, y, z, ray))) continue
          out.push({ room: r.id, level, x: x0 + i * cell + PLATE_W / 2, z: z0 + j * cell + PLATE_L / 2 })
        }
  }
  return out
}

export const DAY = { from: 5 * 60, to: 19 * 60, step: 15 }
export const STEPS = (DAY.to - DAY.from) / DAY.step

export function sunHours(unit: Unit, season: Season): Map<string, boolean[]> {
  const day = new Map(getType(unit.type).rooms.map((r) => [r.id, Array<boolean>(STEPS + 1).fill(false)]))
  for (let i = 0; i <= STEPS; i++) {
    const seen = new Map<string, number>()
    for (const s of sunlit(unit, SEASONS[season], DAY.from + i * DAY.step, 0.25)) seen.set(s.room, (seen.get(s.room) ?? 0) + 1)
    for (const [room, n] of seen) if (n >= 3) day.get(room)![i] = true
  }
  return day
}
