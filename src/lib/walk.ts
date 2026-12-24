/** Walking inside a flat: collision with walls and furniture, and finding a way round them. */
import type { Room, UnitType } from '../data/schema'
import type { Rect, Vec2 } from './geometry'
import { solidRects, startPose } from './interior'

export const EYE_HEIGHT = 1.6
export const PLAYER_RADIUS = 0.2
const CELL = 0.05

export function hitsSolid(p: Vec2, solids: Rect[], radius: number): boolean {
  for (const s of solids) {
    const dx = p.x - Math.max(s.minX, Math.min(p.x, s.maxX))
    const dz = p.z - Math.max(s.minZ, Math.min(p.z, s.maxZ))
    if (dx * dx + dz * dz < radius * radius) return true
  }
  return false
}

/** Moves a person by `delta`, stopping at solids and sliding along them. */
export function moveCircle(from: Vec2, delta: Vec2, solids: Rect[], radius: number): Vec2 {
  // Short steps, so that a slow frame can never carry anyone through a thin wall.
  const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / 0.03))
  const p = { ...from }
  for (let i = 0; i < steps; i++) {
    const x = { x: p.x + delta.x / steps, z: p.z }
    if (!hitsSolid(x, solids, radius)) p.x = x.x
    const z = { x: p.x, z: p.z + delta.z / steps }
    if (!hitsSolid(z, solids, radius)) p.z = z.z
  }
  return p
}

export function roomAt(rooms: Room[], p: Vec2): Room | undefined {
  return rooms.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.z >= r.z && p.z <= r.z + r.d)
}

export interface Nav {
  rooms: Room[]
  solids: Rect[]
  minX: number
  minZ: number
  cols: number
  rows: number
  /** 1 where a person can stand, having walked in through the front door. */
  open: Uint8Array
}

const cache = new Map<string, Nav>()

export function navFor(type: UnitType, furnished = true): Nav {
  const key = `${type.id}/${furnished}`
  const known = cache.get(key)
  if (known) return known
  const { footprint: f } = type
  const nav: Nav = {
    rooms: type.rooms,
    solids: solidRects(type, furnished),
    minX: f.minX,
    minZ: f.minZ,
    cols: Math.ceil((f.maxX - f.minX) / CELL),
    rows: Math.ceil((f.maxZ - f.minZ) / CELL),
    open: new Uint8Array(0),
  }
  const free = new Uint8Array(nav.cols * nav.rows)
  for (let i = 0; i < free.length; i++) free[i] = hitsSolid(cellCentre(nav, i), nav.solids, PLAYER_RADIUS) ? 0 : 1
  nav.open = free
  const from = search(nav, cellOf(nav, startPose(type)))
  nav.open = free.map((_, i) => (from[i]! >= 0 ? 1 : 0))
  cache.set(key, nav)
  return nav
}

function cellCentre(nav: Nav, i: number): Vec2 {
  return { x: nav.minX + ((i % nav.cols) + 0.5) * CELL, z: nav.minZ + (Math.floor(i / nav.cols) + 0.5) * CELL }
}

function cellOf(nav: Nav, p: Vec2): number {
  const clamp = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v)))
  return clamp((p.z - nav.minZ) / CELL, nav.rows) * nav.cols + clamp((p.x - nav.minX) / CELL, nav.cols)
}

/** Spreads out from a cell; each reached cell stores the one it was reached from (-1 = never). */
function search(nav: Nav, start: number, goal = -1): Int32Array {
  const from = new Int32Array(nav.open.length).fill(-1)
  if (!nav.open[start]) return from
  const queue = new Int32Array(nav.open.length)
  let head = 0
  let tail = 0
  queue[tail++] = start
  from[start] = start
  while (head < tail) {
    const i = queue[head++]!
    if (i === goal) break
    const cx = i % nav.cols
    const cz = (i - cx) / nav.cols
    const ok = (dx: number, dz: number) =>
      cx + dx >= 0 && cx + dx < nav.cols && cz + dz >= 0 && cz + dz < nav.rows && nav.open[i + dx + dz * nav.cols] === 1
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const n = i + dx + dz * nav.cols
      // No cutting corners on the diagonal.
      if (!ok(dx, dz) || from[n] !== -1 || !ok(dx, 0) || !ok(0, dz)) continue
      from[n] = i
      queue[tail++] = n
    }
  }
  return from
}

/** Closest spot to stand, in the same room if that room has one. */
function nearestOpen(nav: Nav, p: Vec2): number {
  const room = roomAt(nav.rooms, p)
  let best = -1
  let bestCost = Infinity
  for (let i = 0; i < nav.open.length; i++) {
    if (!nav.open[i]) continue
    const c = cellCentre(nav, i)
    const cost = Math.hypot(c.x - p.x, c.z - p.z) + (room && roomAt([room], c) === undefined ? 100 : 0)
    if (cost < bestCost) {
      bestCost = cost
      best = i
    }
  }
  return best
}

/** `p` itself if a person can stand there, else the nearest free spot. */
export function standNear(nav: Nav, p: Vec2): Vec2 {
  if (!hitsSolid(p, nav.solids, PLAYER_RADIUS)) return { x: p.x, z: p.z }
  const i = nearestOpen(nav, p)
  return i < 0 ? { x: p.x, z: p.z } : cellCentre(nav, i)
}

function clearLine(nav: Nav, a: Vec2, b: Vec2): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.04)
  for (let i = 1; i < n; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }
    if (hitsSolid(p, nav.solids, PLAYER_RADIUS * 0.95)) return false
  }
  return true
}

/** Way from `a` to `b` around walls and furniture, as points to walk to in turn. */
export function findPath(nav: Nav, a: Vec2, b: Vec2): Vec2[] | null {
  const start = nearestOpen(nav, a)
  const goal = nearestOpen(nav, b)
  if (start < 0 || goal < 0) return null
  const from = search(nav, start, goal)
  if (from[goal] === -1) return null
  const cells: Vec2[] = []
  for (let i = goal; i !== start; i = from[i]!) cells.push(cellCentre(nav, i))
  cells.push(cellCentre(nav, start))
  cells.reverse()
  // Pull the path straight: always head for the furthest point in clear view.
  const path: Vec2[] = []
  let at = 0
  let here = a
  while (at < cells.length - 1) {
    let next = cells.length - 1
    while (next > at + 1 && !clearLine(nav, here, cells[next]!)) next--
    here = cells[next]!
    at = next
    path.push(here)
  }
  return path.length > 0 ? path : [cells[0]!]
}

/** Best place to see a room from: its far corner, looking across. The verandah looks out instead. */
export function viewpoint(type: UnitType, roomId: string, furnished = true): Vec2 & { dir: Vec2 } {
  const nav = navFor(type, furnished)
  const room = type.rooms.find((r) => r.id === roomId)!
  const centre = { x: room.x + room.w / 2, z: room.z + room.d / 2 }
  const balcony = type.balconies[0]
  const out = balcony && { '-x': { x: -1, z: 0 }, '+x': { x: 1, z: 0 }, '-z': { x: 0, z: -1 }, '+z': { x: 0, z: 1 } }[balcony.faces]
  if (balcony && out && room.kind === 'verandah') {
    const dir = out
    const rail = { x: balcony.x + balcony.w / 2 - dir.x * 0.85, z: balcony.z + balcony.d / 2 - dir.z * 0.85 }
    return { ...cellCentre(nav, nearestOpen(nav, rail)), dir }
  }
  // The room with the balcony door is seen from the far side, looking towards it.
  const outside = type.rooms.find((r) => r.kind === 'verandah')?.id
  const leads = out && type.doors.some((d) => d.connects.includes(roomId) && d.connects.includes(outside ?? ''))
  let best = cellCentre(nav, nearestOpen(nav, centre))
  let far = 0
  for (let i = 0; i < nav.open.length; i++) {
    if (!nav.open[i]) continue
    const c = cellCentre(nav, i)
    const distance = Math.hypot(c.x - centre.x, c.z - centre.z)
    if (leads && (centre.x - c.x) * out.x + (centre.z - c.z) * out.z <= 0) continue
    if (distance > far && roomAt([room], c)) {
      far = distance
      best = c
    }
  }
  const length = Math.hypot(centre.x - best.x, centre.z - best.z) || 1
  return { ...best, dir: { x: (centre.x - best.x) / length, z: (centre.z - best.z) / length } }
}
