/**
 * Turns one flat type from data/unit-types.json into solid parts: walls, floors,
 * windows, doors and furniture. The dollhouse, walk mode, 2D plan and collision
 * all use these, so they cannot disagree. Metres, in the type's own plan
 * coordinates; y is height above the flat's floor.
 *
 * Heights marked "assumed" are not on the drawing; see PLACEHOLDERS.md.
 */
import type { UnitType } from '../data/schema'
import { furnitureParts, isSolidFurniture } from './furniture'
import { overlapArea, roomRect, type Rect, type Vec2 } from './geometry'

export { isSolidFurniture }

export type Material =
  | 'wall' | 'cap' | 'slab' | 'marble' | 'plank' | 'wallTile' | 'splash' | 'skirting' | 'ceiling' | 'glow'
  | 'frame' | 'door' | 'glass' | 'mirror' | 'curtain' | 'railing'
  | 'wood' | 'cupboard' | 'kitchenAccent' | 'granite' | 'metal' | 'steel' | 'black' | 'ceramic' | 'tray'
  | 'sofa' | 'sofaLight' | 'cushion' | 'accent' | 'rug' | 'rugLight' | 'linen' | 'bedspread' | 'throw' | 'pot' | 'leaf' | 'leafLight'
  | 'artSky' | 'artHill' | 'artField'

export interface Part {
  x: number
  z: number
  w: number
  d: number
  y0: number
  y1: number
  mat: Material
  layer: 'wall' | 'floor' | 'ceiling' | 'fitting' | 'furniture' | 'slab'
  room?: string
  /** `soft` is a box with rounded edges. */
  shape?: 'box' | 'cylinder' | 'ball' | 'soft'
  /** Rounding of a `soft` shape, metres. */
  radius?: number
  /** Turn around the part's own centre, radians. */
  yaw?: number
  /** How far the top is pushed sideways: makes the slanted bars of the railing. */
  lean?: { x: number; z: number }
}

export const CEILING = 2.8 // assumed: 3.0 m floor to floor less a 0.2 m slab
const WINDOW_HEAD = 2.25 // assumed: level with the doors
const OPENING_HEAD = 2.45 // assumed beam over the passage
const RAIL_H = 1.05 // assumed
const SHELL = 0.125
const FLOOR_T = 0.012
const EPS = 1e-6

type XZ = Pick<Rect, 'minX' | 'minZ' | 'maxX' | 'maxZ'>

const toXZ = (r: XZ) => ({ x: r.minX, z: r.minZ, w: r.maxX - r.minX, d: r.maxZ - r.minZ })
const grow = (r: Rect, x: number, z = x): Rect => ({ minX: r.minX - x, minZ: r.minZ - z, maxX: r.maxX + x, maxZ: r.maxZ + z })

/** The area covered by `solids` but not by `holes`, as rectangles that never overlap. */
export function fillRects(solids: Rect[], holes: Rect[]): Rect[] {
  const all = [...solids, ...holes]
  const cuts = (values: number[]) =>
    values.sort((a, b) => a - b).filter((v, i, list) => i === 0 || v - list[i - 1]! > EPS)
  const xs = cuts(all.flatMap((r) => [r.minX, r.maxX]))
  const zs = cuts(all.flatMap((r) => [r.minZ, r.maxZ]))
  const covers = (list: Rect[], x: number, z: number) => list.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)
  const done: Rect[] = []
  let open: Rect[] = []
  for (let j = 0; j + 1 < zs.length; j++) {
    const z = (zs[j]! + zs[j + 1]!) / 2
    const strips: Rect[] = []
    for (let i = 0; i + 1 < xs.length; i++) {
      const x = (xs[i]! + xs[i + 1]!) / 2
      if (!covers(solids, x, z) || covers(holes, x, z)) continue
      const last = strips.at(-1)
      if (last && last.maxX === xs[i]) last.maxX = xs[i + 1]!
      else strips.push({ minX: xs[i]!, maxX: xs[i + 1]!, minZ: zs[j]!, maxZ: zs[j + 1]! })
    }
    // Join strips of the same width with the row before.
    const next: Rect[] = []
    for (const s of strips) {
      const above = open.find((o) => o.minX === s.minX && o.maxX === s.maxX)
      if (above) {
        above.maxZ = s.maxZ
        next.push(above)
      } else next.push(s)
    }
    done.push(...open.filter((o) => !next.includes(o)))
    open = next
  }
  return [...done, ...open]
}

/** Cupboard recess plus the thin wall around it. */
function recessShell(r: UnitType['recesses'][number]): Rect {
  const s = grow(roomRect(r), SHELL)
  if (r.faces === '-x') s.maxX = r.x + r.w
  if (r.faces === '+x') s.minX = r.x
  if (r.faces === '-z') s.maxZ = r.z + r.d
  if (r.faces === '+z') s.minZ = r.z
  return s
}

/** Outline of the flat with its cupboard bays and ducts. */
export function shell(type: UnitType): Rect[] {
  return [...type.massing.map(roomRect), ...type.recesses.map(recessShell), ...type.ducts.map((d) => roomRect(d.outer))]
}

export function wallParts(type: UnitType): Part[] {
  const wall = (r: Rect, y0: number, y1: number): Part => ({ ...toXZ(r), y0, y1, mat: 'wall', layer: 'wall' })
  const holes = [...type.rooms, ...type.doors, ...type.openings, ...type.windows, ...type.balconies, ...type.recesses]
    .map(roomRect)
    .concat(type.ducts.map((d) => roomRect(d.inner)))
  const parts = fillRects(shell(type), holes).map((r) => wall(r, 0, CEILING))
  for (const w of type.windows) {
    parts.push(wall(roomRect(w), 0, WINDOW_HEAD - w.height), wall(roomRect(w), WINDOW_HEAD, CEILING))
  }
  for (const d of type.doors) {
    // A sliding door is drawn as a line: give the beam above it some thickness.
    const r = roomRect(d)
    parts.push(wall(d.w * d.d > EPS ? r : grow(r, d.w < EPS ? 0.05 : 0, d.d < EPS ? 0.05 : 0), d.height, CEILING))
  }
  for (const o of type.openings) if (o.w * o.d > EPS) parts.push(wall(roomRect(o), OPENING_HEAD, CEILING))
  for (const b of type.balconies) parts.push(wall(roomRect(b), 0, 0.1), wall(roomRect(b), 2.5, CEILING))
  for (const r of type.recesses) parts.push(wall(roomRect(r), 2.25, CEILING))
  return parts
}

/** A thin band against the walls of a room, open at doors and gaps. */
function wallBand(type: UnitType, room: UnitType['rooms'][number], t: number): Rect[] {
  const r = roomRect(room)
  const gaps = [...type.doors, ...type.openings, ...type.recesses, ...type.balconies].map((g) => grow(roomRect(g), 0.06))
  return fillRects([r], [grow(r, -t), ...gaps])
}

function finishes(type: UnitType): Part[] {
  const out: Part[] = []
  for (const room of type.rooms) {
    const wet = room.kind === 'toilet'
    out.push({ ...toXZ(roomRect(room)), y0: 0, y1: FLOOR_T, mat: wet ? 'plank' : 'marble', layer: 'floor', room: room.id })
    out.push({ ...toXZ(roomRect(room)), y0: CEILING - 0.01, y1: CEILING, mat: 'ceiling', layer: 'ceiling', room: room.id })
    for (const r of wallBand(type, room, FLOOR_T))
      out.push({ ...toXZ(r), y0: 0, y1: wet ? 1.44 : 0.1, mat: wet ? 'wallTile' : 'skirting', layer: 'fitting', room: room.id })
    if (room.kind === 'living' || room.kind === 'bedroom') {
      // Dropped border with a warm light strip, as in the owner's model-flat videos.
      const inner = grow(roomRect(room), -0.38)
      for (const r of fillRects([roomRect(room)], [inner]))
        out.push({ ...toXZ(r), y0: 2.62, y1: CEILING - 0.01, mat: 'ceiling', layer: 'ceiling', room: room.id })
      for (const r of fillRects([inner], [grow(inner, -0.03)]))
        out.push({ ...toXZ(r), y0: 2.69, y1: 2.73, mat: 'glow', layer: 'ceiling', room: room.id })
      out.push(...fan({ x: room.x + room.w / 2, z: room.z + room.d / 2 }, room.id))
    }
  }
  for (const gap of [...type.doors, ...type.openings])
    if (gap.w * gap.d > EPS) out.push({ ...toXZ(roomRect(gap)), y0: 0, y1: FLOOR_T, mat: 'marble', layer: 'floor' })
  return out
}

function fan(c: Vec2, room: string): Part[] {
  const part = (dx: number, dz: number, w: number, d: number, y0: number, y1: number, extra: Partial<Part> = {}): Part => ({
    x: c.x + dx - w / 2, z: c.z + dz - d / 2, w, d, y0, y1, mat: 'frame', layer: 'ceiling', room, ...extra,
  })
  return [
    part(0, 0, 0.03, 0.03, 2.5, CEILING),
    part(0, 0, 0.2, 0.2, 2.42, 2.52, { shape: 'cylinder' }),
    ...[0, 1, 2].map((i) => {
      const a = (i * 2 * Math.PI) / 3
      return part(Math.cos(a) * 0.34, -Math.sin(a) * 0.34, 0.52, 0.12, 2.45, 2.46, { yaw: a })
    }),
  ]
}

/** Position along and across a wall opening, whichever way the wall runs. */
function along(o: { wallAxis: 'x' | 'z'; x: number; z: number; w: number; d: number }) {
  const runX = o.wallAxis === 'x'
  const start = runX ? o.x : o.z
  const length = runX ? o.w : o.d
  const mid = runX ? o.z + o.d / 2 : o.x + o.w / 2
  const thick = runX ? o.d : o.w
  /** a..a+len along the wall, centred `off` from its middle, `t` thick. */
  const slab = (a: number, len: number, off: number, t: number) =>
    runX ? { x: start + a, z: mid + off - t / 2, w: len, d: t } : { x: mid + off - t / 2, z: start + a, w: t, d: len }
  return { length, thick, slab }
}

function windowParts(type: UnitType): Part[] {
  return type.windows.flatMap((w) => {
    const { length, thick, slab } = along(w)
    const y0 = WINDOW_HEAD - w.height
    const y1 = WINDOW_HEAD
    const part = (r: ReturnType<typeof slab>, a: number, b: number, mat: Material): Part => ({ ...r, y0: a, y1: b, mat, layer: 'fitting', room: w.room })
    const f = 0.05
    const out = [
      part(slab(0, length, 0, 0.07), y0, y0 + f, 'frame'),
      part(slab(0, length, 0, 0.07), y1 - f, y1, 'frame'),
      part(slab(0, f, 0, 0.07), y0 + f, y1 - f, 'frame'),
      part(slab(length - f, f, 0, 0.07), y0 + f, y1 - f, 'frame'),
      part(slab(length / 2 - f / 2, f, 0, 0.05), y0 + f, y1 - f, 'frame'),
      part(slab(f, length - 2 * f, 0, 0.008), y0 + f, y1 - f, 'glass'),
    ]
    const kind = type.rooms.find((r) => r.id === w.room)?.kind
    if (kind === 'bedroom' || kind === 'living') {
      const inward = (w.faces.startsWith('-') ? 1 : -1) * (thick / 2 + 0.06)
      const c = Math.min(0.24, length * 0.2)
      const hang = (from: number) => {
        const place = slab(from, c, inward, 0.07)
        // Short curtains where a headboard stands below the window.
        const beds = type.furniture.filter((f) => f.kind === 'bed' && overlapArea(roomRect(f), roomRect(place)) > EPS)
        return part(place, beds.length ? Math.max(y0 - 0.15, 1.08) : y0 - 0.15, 2.36, 'curtain')
      }
      out.push(
        hang(0),
        hang(length - c),
        part(slab(-0.02, length + 0.04, inward, 0.025), 2.36, 2.385, 'metal'),
      )
    }
    return out
  })
}

/** Fixed glass at each end of a wide sliding door; the middle stands open. */
function fixedPanels(type: UnitType): Rect[] {
  return type.doors
    .filter((d) => d.type === 'D4')
    .flatMap((d) => {
      const { length, slab } = along(d)
      return [slab(0, length / 4, 0, 0.06), slab(length * 0.75, length / 4, 0, 0.06)].map(roomRect)
    })
}

function doorParts(type: UnitType): Part[] {
  return type.doors.flatMap((door) => {
    const { length, thick, slab } = along(door)
    const part = (r: { x: number; z: number; w: number; d: number }, y0: number, y1: number, mat: Material): Part => ({ ...r, y0, y1, mat, layer: 'fitting' })
    const f = 0.05
    const t = Math.max(thick, 0.06) + 0.024
    const frame = [
      part(slab(0, f, 0, t), 0, door.height, 'frame'),
      part(slab(length - f, f, 0, t), 0, door.height, 'frame'),
      part(slab(f, length - 2 * f, 0, t), door.height - f, door.height, 'frame'),
    ]
    if (door.type === 'D4') {
      const q = length / 4
      return [
        ...frame,
        ...[0, length - q].flatMap((a) => [
          part(slab(a + f, q - 2 * f, 0, 0.01), f, door.height - f, 'glass'),
          part(slab(a, q, 0, 0.05), FLOOR_T, f, 'frame'),
          part(slab(a === 0 ? q - f : a, f, 0, 0.05), f, door.height - f, 'frame'),
        ]),
      ]
    }
    const leafT = 0.04
    const front = door.connects.includes('common')
    if (front || !door.hinge || !door.swingInto) return [...frame, part(slab(f, length - 2 * f, 0, leafT), FLOOR_T, door.height - f, 'door')]
    // Inner doors stand open at a right angle, against the hinge side.
    const room = type.rooms.find((r) => r.id === door.swingInto)!
    const runX = door.wallAxis === 'x'
    const start = runX ? door.x : door.z
    const hingeLow = Math.abs((runX ? door.hinge.x : door.hinge.z) - start) < length / 2
    const across = hingeLow ? start + 0.015 : start + length - leafT - 0.015
    const wallLow = runX ? door.z : door.x
    const wallHigh = wallLow + thick
    const intoLow = (runX ? room.z + room.d / 2 : room.x + room.w / 2) < wallLow
    const reach = length - 2 * f
    const from = intoLow ? wallLow - reach : wallHigh
    const leaf = runX ? { x: across, z: from, w: leafT, d: reach } : { x: from, z: across, w: reach, d: leafT }
    return [...frame, part(leaf, FLOOR_T + 0.005, door.height - f, 'door')]
  })
}

export function railingParts(type: UnitType): Part[] {
  return type.balconies.flatMap((b) => {
    const runX = b.w > b.d
    const { length, slab } = along({ ...b, wallAxis: runX ? 'x' : 'z' })
    const part = (a: number, len: number, t: number, y0: number, y1: number, lean = 0): Part => ({
      ...slab(a, len, 0, t), y0, y1, mat: 'railing', layer: 'fitting', lean: lean ? (runX ? { x: lean, z: 0 } : { x: 0, z: lean }) : undefined,
    })
    const out = [part(0, length, 0.06, RAIL_H - 0.05, RAIL_H), part(0, length, 0.03, 0.16, 0.19)]
    // Slanted bars that change direction panel by panel, like the grills on site.
    const panels = Math.round(length / 0.7)
    const pw = length / panels
    for (let i = 0; i <= panels; i++) out.push(part(Math.min(i * pw, length - 0.03), 0.03, 0.03, 0.1, RAIL_H - 0.05))
    for (let i = 0; i < panels; i++) {
      const lean = 0.24 * (i % 2 ? -1 : 1)
      for (let k = 0; k < 4; k++) {
        const a = i * pw + (lean < 0 ? 0.24 : 0) + 0.03 + (k * (pw - 0.3)) / 3
        out.push(part(a, 0.018, 0.018, 0.19, RAIL_H - 0.05, lean))
      }
    }
    return out
  })
}

function builtIns(type: UnitType): Part[] {
  const out: Part[] = type.recesses.flatMap((r) =>
    furnitureParts({
      id: r.id, kind: 'wardrobe', room: r.room, x: r.x, z: r.z, w: r.w, d: r.d,
      // A recess faces outwards on the drawing; its doors open into the room.
      faces: ({ '-x': '+x', '+x': '-x', '-z': '+z', '+z': '-z' } as const)[r.faces],
    }),
  )
  // Tiled splashback behind the worktops, stopping at windows.
  for (const c of type.furniture.filter((f) => f.kind === 'counter')) {
    const t = 0.012
    const strip = {
      '+z': { x: c.x, z: c.z, w: c.w, d: t },
      '-z': { x: c.x, z: c.z + c.d - t, w: c.w, d: t },
      '+x': { x: c.x, z: c.z, w: t, d: c.d },
      '-x': { x: c.x + c.w - t, z: c.z, w: t, d: c.d },
    }[c.faces]
    for (const r of fillRects([roomRect(strip)], type.windows.map((w) => grow(roomRect(w), 0.05))))
      out.push({ ...toXZ(r), y0: 0.86, y1: 1.5, mat: 'splash', layer: 'fitting', room: c.room })
  }
  return out
}

/** Everything inside one flat, from floor to ceiling. */
export function interiorParts(type: UnitType): Part[] {
  return [
    ...wallParts(type),
    ...finishes(type),
    ...windowParts(type),
    ...doorParts(type),
    ...railingParts(type),
    ...builtIns(type),
    ...type.furniture.flatMap(furnitureParts),
  ]
}

/** Floor slab under the flat, for the dollhouse (the building has its own). */
export function slabParts(type: UnitType): Part[] {
  return fillRects(shell(type).map((r) => grow(r, 0.05)), type.ducts.map((d) => roomRect(d.inner))).map((r) => ({
    ...toXZ(r), y0: -0.25, y1: 0, mat: 'slab', layer: 'slab',
  }))
}

/** Slices everything off above `height`, with a dark top on the cut walls, like a dollhouse. */
export function cutAt(parts: Part[], height: number): Part[] {
  return parts.flatMap((p) => {
    if (p.y0 >= height - EPS) return []
    if (p.y1 <= height) return [p]
    if (p.layer !== 'wall') return [{ ...p, y1: height }]
    return [
      { ...p, y1: height - 0.01 },
      { ...p, y0: height - 0.01, y1: height, mat: 'cap' as const },
    ]
  })
}

/** Where furniture stands, and how high the floor or rug under it is: for a soft shadow round its foot. */
export function contactShadows(type: UnitType): { rect: Rect; y: number }[] {
  const rugs = type.furniture.filter((f) => f.kind === 'rug').map(roomRect)
  return type.furniture.filter(isSolidFurniture).map((f) => {
    const rect = roomRect(f)
    return { rect, y: rugs.some((r) => overlapArea(r, rect) > 0) ? 0.029 : 0.0145 }
  })
}

/** Plan rectangles that stop a person: walls, windows, railings, glass, cupboards, furniture. */
export function solidRects(type: UnitType): Rect[] {
  return [
    ...wallParts(type).filter((p) => p.y0 < 1.8).map(roomRect),
    ...type.recesses.map(roomRect),
    ...type.doors.filter((d) => d.connects.includes('common')).map(roomRect),
    ...fixedPanels(type),
    ...type.furniture.filter(isSolidFurniture).map(roomRect),
  ]
}

/** Where a visitor stands on entering: just inside the front door, looking across the room. */
export function startPose(type: UnitType): Vec2 & { dir: Vec2 } {
  const door = type.doors.find((d) => d.connects.includes('common'))!
  const room = type.rooms.find((r) => r.id === door.swingInto) ?? type.rooms[0]!
  const c = { x: door.x + door.w / 2, z: door.z + door.d / 2 }
  const inward =
    door.wallAxis === 'x' ? { x: 0, z: Math.sign(room.z + room.d / 2 - c.z) } : { x: Math.sign(room.x + room.w / 2 - c.x), z: 0 }
  const at = { x: c.x + inward.x * 0.5, z: c.z + inward.z * 0.5 }
  const look = { x: room.x + room.w / 2 - at.x, z: room.z + room.d / 2 - at.z }
  const length = Math.hypot(look.x, look.z)
  return { ...at, dir: { x: look.x / length, z: look.z / length } }
}

export interface Lamp {
  room: string
  rect: Rect
  x: number
  y: number
  z: number
  /** 1 = a normal room lamp. */
  power: number
}

/** One lamp per room, for the evening view. Its light stays inside `rect`. */
export function roomLamps(type: UnitType): Lamp[] {
  return type.rooms.map((r) => ({
    room: r.id,
    rect: roomRect(r),
    x: r.x + r.w / 2,
    y: 2.6,
    z: r.z + r.d / 2,
    power: r.kind === 'verandah' ? 0.45 : r.kind === 'passage' ? 0.7 : r.kind === 'living' ? 1.25 : 1,
  }))
}
