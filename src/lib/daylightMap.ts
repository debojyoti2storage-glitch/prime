/**
 * How much daylight reaches each spot of a flat, worked out once per flat type: straight from the
 * windows (walls block it, open doors let it through) plus light passed on from surface to surface.
 */
import type { UnitType } from '../data/schema'
import { roomRect, type Rect, type Vec2 } from './geometry'
import { CEILING, shell, wallParts } from './interior'

export interface DaylightMap {
  minX: number
  minZ: number
  cell: number
  cols: number
  rows: number
  /** 0 = dark, 1 = beside a window. */
  amount: Float32Array
  /** Direction the light mostly comes from, as x, z pairs of length 0 to 1. */
  from: Float32Array
  /** Share of wall close by: high in corners, where less light gets in. */
  nook: Float32Array
}

const CELL = 0.05
const EDGE = 0.4
const cache = new Map<string, DaylightMap>()

interface Source extends Vec2 {
  /** Into the flat. */
  dir: Vec2
  area: number
}

const INTO = { '-x': { x: 1, z: 0 }, '+x': { x: -1, z: 0 }, '-z': { x: 0, z: 1 }, '+z': { x: 0, z: -1 } } as const
const has = (list: Rect[], x: number, z: number) => list.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)

function sources(type: UnitType): Source[] {
  const rooms = type.rooms.map(roomRect)
  const holes = [...type.windows.map((w) => ({ ...w, height: w.height })), ...type.balconies.map((b) => ({ ...b, height: 1.7 }))]
  return holes.flatMap((o) => {
    const dir = INTO[o.faces]
    const c = { x: o.x + o.w / 2, z: o.z + o.d / 2 }
    // A window onto the balcony only passes on the light that comes in there.
    if (has(rooms, c.x - dir.x * 0.4, c.z - dir.z * 0.4)) return []
    const width = dir.x ? o.d : o.w
    const n = Math.max(2, Math.round(width / 0.35))
    return Array.from({ length: n }, (_, i) => {
      const along = ((i + 0.5) / n - 0.5) * width
      return { x: c.x + (dir.x ? 0 : along), z: c.z + (dir.x ? along : 0), dir, area: (width / n) * o.height }
    })
  })
}

/** Lets light seep on in all four directions, stopping at walls. */
function spread(light: Float32Array, wall: Uint8Array, cols: number, rows: number, reach: number): Float32Array {
  const keep = Math.exp(-CELL / reach)
  const out = new Float32Array(light.length)
  const run = (start: number, step: number, count: number) => {
    let v = 0
    for (let k = 0, i = start; k < count; k++, i += step) {
      v = wall[i] ? 0 : v * keep + light[i]! * (1 - keep)
      out[i]! += v / 4
    }
  }
  for (let r = 0; r < rows; r++) {
    run(r * cols, 1, cols)
    run(r * cols + cols - 1, -1, cols)
  }
  for (let c = 0; c < cols; c++) {
    run(c, cols, rows)
    run((rows - 1) * cols + c, -cols, rows)
  }
  return out
}

/** Average over a square of 2r+1 cells. */
function blur(src: Float32Array, cols: number, rows: number, r: number): Float32Array {
  const pass = (from: Float32Array, lines: number, count: number, lineStep: number, step: number) => {
    const out = new Float32Array(from.length)
    for (let l = 0; l < lines; l++)
      for (let k = 0; k < count; k++) {
        let sum = 0
        for (let j = -r; j <= r; j++) sum += from[l * lineStep + Math.max(0, Math.min(count - 1, k + j)) * step]!
        out[l * lineStep + k * step] = sum / (2 * r + 1)
      }
    return out
  }
  return pass(pass(src, rows, cols, cols, 1), cols, rows, 1, cols)
}

export function bakeDaylight(type: UnitType): DaylightMap {
  const known = cache.get(type.id)
  if (known) return known
  const outline = shell(type)
  const minX = Math.min(...outline.map((r) => r.minX)) - EDGE
  const minZ = Math.min(...outline.map((r) => r.minZ)) - EDGE
  const cols = Math.ceil((Math.max(...outline.map((r) => r.maxX)) + EDGE - minX) / CELL)
  const rows = Math.ceil((Math.max(...outline.map((r) => r.maxZ)) + EDGE - minZ) / CELL)
  const walls = wallParts(type).filter((p) => p.y0 === 0 && p.y1 === CEILING).map(roomRect)
  const n = cols * rows
  const wall = new Uint8Array(n)
  const inside = new Uint8Array(n)
  const each = (fn: (i: number, x: number, z: number) => void) => {
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) fn(i, minX + (c + 0.5) * CELL, minZ + (r + 0.5) * CELL)
  }
  each((i, x, z) => {
    inside[i] = has(outline, x, z) ? 1 : 0
    wall[i] = has(walls, x, z) ? 1 : 0
  })

  const direct = new Float32Array(n)
  const from = new Float32Array(n * 2)
  const all = sources(type)
  each((i, x, z) => {
    if (!inside[i] || wall[i]) return
    for (const s of all) {
      const dx = s.x - x
      const dz = s.z - z
      const facing = -(dx * s.dir.x + dz * s.dir.z)
      if (facing <= 0) continue
      const d2 = dx * dx + dz * dz
      const d = Math.sqrt(d2)
      const light = (s.area * facing) / d / (d2 + 0.35)
      if (light < 0.002) continue
      // Shorter than the thinnest wall, 10 cm.
      const steps = Math.ceil(d / 0.08)
      const stepX = dx / steps / CELL
      const stepZ = dz / steps / CELL
      let atX = (x - minX) / CELL
      let atZ = (z - minZ) / CELL
      let clear = true
      for (let k = 1; k < steps && clear; k++) {
        atX += stepX
        atZ += stepZ
        clear = !wall[(atZ | 0) * cols + (atX | 0)]
      }
      if (!clear) continue
      direct[i]! += light
      from[i * 2]! += (light * dx) / d
      from[i * 2 + 1]! += (light * dz) / d
    }
  })

  const first = spread(direct, wall, cols, rows, 1.6)
  const second = spread(first, wall, cols, rows, 1.6)
  const third = spread(second, wall, cols, rows, 2.2)
  const amount = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    if (!inside[i]) {
      amount[i] = 1
      continue
    }
    const bounced = first[i]! * 0.6 + second[i]! * 0.6 + third[i]! * 0.6
    amount[i] = 1 - Math.exp(-0.9 * (direct[i]! * 0.7 + bounced))
    const total = direct[i]! + bounced || 1
    from[i * 2]! /= total
    from[i * 2 + 1]! /= total
  }
  // Give the edge of each wall the light of the room beside it, so that blending between cells shows no dark line.
  for (let pass = 0; pass < 2; pass++) {
    const done = wall.slice()
    each((i) => {
      if (!done[i]) return
      let [count, sum, x, z] = [0, 0, 0, 0]
      for (const j of [i - 1, i + 1, i - cols, i + cols]) {
        if (j < 0 || j >= n || done[j] || !inside[j]) continue
        count++
        sum += amount[j]!
        x += from[j * 2]!
        z += from[j * 2 + 1]!
      }
      if (!count) return
      amount[i] = sum / count
      from[i * 2] = x / count
      from[i * 2 + 1] = z / count
      wall[i] = 0
    })
  }
  const solid = Float32Array.from({ length: n }, () => 0)
  each((i, x, z) => {
    solid[i] = has(walls, x, z) ? 1 : 0
  })
  const map: DaylightMap = { minX, minZ, cell: CELL, cols, rows, amount, from, nook: blur(blur(solid, cols, rows, 2), cols, rows, 3) }
  cache.set(type.id, map)
  return map
}
