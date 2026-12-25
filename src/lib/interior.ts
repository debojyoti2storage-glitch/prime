/**
 * Turns one flat type from data/unit-types.json into solid parts: walls, floors,
 * windows, doors and furniture. The dollhouse, walk mode, 2D plan and collision
 * all use these, so they cannot disagree. Metres, in the type's own plan
 * coordinates; y is height above the flat's floor.
 *
 * Heights marked "assumed" are not on the drawing; see PLACEHOLDERS.md.
 */
import type { UnitType } from '../data/schema'
import { furnitureParts, isSolidFurniture, shownFurniture, wallCabinet } from './furniture'
import { overlapArea, roomRect, type Rect, type Vec2 } from './geometry'

export { isSolidFurniture, shownFurniture }

export type Material =
  | 'wall' | 'cap' | 'slab' | 'marble' | 'plank' | 'wallTile' | 'splash' | 'ceiling' | 'cove' | 'glow'
  | 'frame' | 'door' | 'glass' | 'mirror' | 'curtain' | 'railing' | 'plate' | 'fan'
  | 'wood' | 'darkWood' | 'oak' | 'bronze' | 'cupboard' | 'kitchenAccent' | 'granite' | 'metal' | 'steel' | 'black' | 'screen' | 'ceramic' | 'tray'
  | 'sofa' | 'sofaLight' | 'cushion' | 'accent' | 'rug' | 'linen' | 'bedspread' | 'throw' | 'towel' | 'pot' | 'soil' | 'leaf' | 'leafLight'
  | 'art' | 'book' | 'fruit' | 'tv'
  | 'teal' | 'rust' | 'sage' | 'mustard' | 'printRust' | 'printSage' | 'printTeal'
  | 'tartan' | 'berry' | 'knitCream' | 'knitSage' | 'knitClay' | 'gold' | 'jute' | 'velvet'
  | 'paperSand' | 'paperSage' | 'paperClay' | 'paperTeal'

/** The files in src/assets/models; scripts/models.json says where they come from. */
export type ModelName =
  | 'sofa' | 'coffee' | 'diner' | 'nightstand' | 'sideboard' | 'bigplant' | 'smallplant' | 'pendant' | 'vase' | 'tea' | 'basket' | 'bowl' | 'lantern'
  | 'patiochair' | 'patiotable'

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
  /**
   * `soft` is a box with rounded edges, `pillow` thins out to its edges, `drape` is cloth laid over a box,
   * `folds` a hanging curtain, `blade` a leaf that bends over by `lean`.
   */
  shape?: 'box' | 'cylinder' | 'ball' | 'soft' | 'pillow' | 'drape' | 'folds' | 'blade' | 'tufted'
  /** Which way the buttoned side of a `tufted` panel looks. */
  front?: { x: number; z: number }
  /** A ready-made 3D model, fitted into this box and turned by `yaw`. */
  model?: ModelName
  /** Drawn only until this model has arrived. */
  standIn?: ModelName
  /** Rounding of a `soft` shape, metres. */
  radius?: number
  /** Turn around the part's own centre, radians. */
  yaw?: number
  /** How far the top is pushed sideways: makes the slanted bars of the railing. */
  lean?: { x: number; z: number }
  /** Width of the top compared with the foot, for round shapes. How far a model may reach over its box, for models. */
  taper?: number
  /** Height of the folds in a `drape`, metres. */
  rumple?: number
  /** Which picture of a set to show, for `art` and `rug`. */
  tile?: number
  /** Small detail that weak graphics leave out. */
  fine?: boolean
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

/** Height of the tiles on toilet walls: patterned bands below, plain white above. */
export const TILE_BANDS = 1.44
export const TILE_TOP = 2.16

function finishes(type: UnitType, furnished: boolean): Part[] {
  const out: Part[] = []
  for (const room of type.rooms) {
    const wet = room.kind === 'toilet'
    const place = (r: Rect, y0: number, y1: number, mat: Material, layer: Part['layer']): Part => ({ ...toXZ(r), y0, y1, mat, layer, room: room.id })
    const whole = roomRect(room)
    out.push(place(whole, 0, FLOOR_T, wet ? 'plank' : 'marble', 'floor'), place(whole, CEILING - 0.01, CEILING, 'ceiling', 'ceiling'))
    const band = wallBand(type, room, FLOOR_T)
    out.push(...band.map((r) => place(r, 0, wet ? TILE_BANDS : 0.1, wet ? 'wallTile' : 'marble', 'fitting')))
    if (wet) {
      const windows = type.windows.map((w) => grow(roomRect(w), 0.03))
      out.push(...fillRects(band, windows).map((r) => place(r, TILE_BANDS, TILE_TOP, 'wallTile', 'fitting')))
    }
    const c = { x: room.x + room.w / 2, z: room.z + room.d / 2 }
    if (furnished && (room.kind === 'living' || room.kind === 'bedroom')) {
      // Dropped border with a warm light strip and spotlights, as in the owner's model-flat videos.
      const inner = grow(whole, -0.38)
      out.push(...fillRects([whole], [inner]).map((r) => place(r, 2.62, CEILING - 0.01, 'cove', 'ceiling')))
      out.push(...fillRects([inner], [grow(inner, -0.03)]).map((r) => place(r, 2.69, 2.73, 'glow', 'ceiling')))
      out.push(...spots(grow(whole, -0.19), room.id), ...fan(c, room.id))
    } else out.push(...ceilingLight(c, room.id, room.kind === 'living' || room.kind === 'bedroom' ? 0.34 : 0.24))
  }
  for (const gap of [...type.doors, ...type.openings, ...type.recesses])
    if (gap.w * gap.d > EPS) out.push({ ...toXZ(roomRect(gap)), y0: 0, y1: FLOOR_T, mat: 'marble', layer: 'floor' })
  // Skirting inside the alcoves, open towards the room.
  for (const r of type.recesses) {
    const hole = roomRect(r)
    const inner = grow(hole, -FLOOR_T)
    if (r.faces === '-x') inner.maxX = hole.maxX
    if (r.faces === '+x') inner.minX = hole.minX
    if (r.faces === '-z') inner.maxZ = hole.maxZ
    if (r.faces === '+z') inner.minZ = hole.minZ
    if (!furnished) for (const b of fillRects([hole], [inner])) out.push({ ...toXZ(b), y0: 0, y1: 0.04, mat: 'marble', layer: 'fitting' })
  }
  return out
}

/** Wallpaper behind the beds, one colour per bed style, and a deep one behind the sofa. */
const PAPERS = ['paperSand', 'paperSage', 'paperClay'] as const
const PAPER_T = 0.006

function wallpaper(type: UnitType): Part[] {
  return type.furniture.flatMap((item) => {
    if (item.kind !== 'bed' && item.kind !== 'sofa') return []
    const room = roomRect(type.rooms.find((r) => r.id === item.room)!)
    // The wall behind its back.
    const alongX = item.faces.endsWith('z')
    const low = item.faces.startsWith('+')
    const face = alongX ? (low ? room.minZ : room.maxZ) : low ? room.minX : room.maxX
    const holes = [...type.windows.map((w) => ({ ...w, y0: WINDOW_HEAD - w.height, y1: WINDOW_HEAD })), ...type.doors.map((d) => ({ ...d, y0: 0, y1: d.height })),
      ...[...type.openings, ...type.recesses].map((o) => ({ ...o, y0: 0, y1: OPENING_HEAD }))]
      .map((o) => ({ ...o, r: roomRect(o) }))
      .filter(({ r }) => (alongX ? r.minZ <= face + 0.02 && r.maxZ >= face - 0.02 : r.minX <= face + 0.02 && r.maxX >= face - 0.02))
      .map(({ r, y0, y1 }) => ({ minX: (alongX ? r.minX : r.minZ) - 0.05, maxX: (alongX ? r.maxX : r.maxZ) + 0.05, minZ: y0 - 0.05, maxZ: y1 + 0.05 }))
    const wall = { minX: alongX ? room.minX : room.minZ, maxX: alongX ? room.maxX : room.maxZ, minZ: 0.1, maxZ: 2.62 }
    const at = low ? face : face - PAPER_T
    return fillRects([wall], holes).map((r): Part => ({
      ...(alongX ? { x: r.minX, z: at, w: r.maxX - r.minX, d: PAPER_T } : { x: at, z: r.minX, w: PAPER_T, d: r.maxX - r.minX }),
      y0: r.minZ, y1: r.maxZ, mat: item.kind === 'sofa' ? 'paperTeal' : PAPERS[(item.style ?? 0) % 3]!, layer: 'fitting', room: item.room,
    }))
  })
}

const disc = (c: Vec2, dia: number, y0: number, y1: number, mat: Material, room: string, fine = false): Part => ({
  x: c.x - dia / 2, z: c.z - dia / 2, w: dia, d: dia, y0, y1, mat, layer: 'ceiling', room, shape: 'cylinder', fine,
})

/** A plain round lamp on the ceiling. */
function ceilingLight(c: Vec2, room: string, dia: number): Part[] {
  return [disc(c, dia, 2.745, CEILING - 0.01, 'plate', room), disc(c, dia - 0.04, 2.725, 2.745, 'glow', room)]
}

/** Small round lamps in the dropped border, along the middle of each side. */
function spots(line: Rect, room: string): Part[] {
  const [w, d] = [line.maxX - line.minX, line.maxZ - line.minZ]
  const share = (length: number) => {
    const n = Math.max(2, Math.round(length / 1.3))
    return Array.from({ length: n }, (_, i) => (i + 0.5) / n)
  }
  const at = [
    ...share(w).flatMap((t) => [line.minZ, line.maxZ].map((z) => ({ x: line.minX + t * w, z }))),
    ...share(d).flatMap((t) => [line.minX, line.maxX].map((x) => ({ x, z: line.minZ + t * d }))),
  ]
  return at.flatMap((c) => [disc(c, 0.1, 2.612, 2.62, 'plate', room, true), disc(c, 0.07, 2.609, 2.612, 'glow', room, true)])
}

function fan(c: Vec2, room: string): Part[] {
  const blade = (a: number): Part[] => {
    const at = (r: number, w: number, d: number, y0: number, y1: number, mat: Material): Part => ({
      x: c.x + Math.cos(a) * r - w / 2, z: c.z - Math.sin(a) * r - d / 2, w, d, y0, y1, mat, layer: 'ceiling', room, yaw: a,
    })
    return [at(0.13, 0.14, 0.035, 2.462, 2.47, 'metal'), { ...at(0.38, 0.44, 0.125, 2.452, 2.464, 'fan'), shape: 'soft', radius: 0.0055 }]
  }
  return [
    disc(c, 0.46, CEILING - 0.025, CEILING - 0.01, 'plate', room, true),
    { ...disc(c, 0.12, 2.7, CEILING - 0.02, 'fan', room), taper: 1.3 },
    disc(c, 0.022, 2.52, 2.72, 'metal', room),
    disc(c, 0.19, 2.44, 2.5, 'fan', room),
    { ...disc(c, 0.19, 2.5, 2.53, 'fan', room), taper: 0.45 },
    disc(c, 0.196, 2.462, 2.476, 'metal', room, true),
    { ...disc(c, 0.09, 2.42, 2.44, 'metal', room), taper: 1.4 },
    ...[0.5, 2.594, 4.689].flatMap(blade),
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

const SILL = 0.02

function windowParts(type: UnitType, furnished: boolean): Part[] {
  return type.windows.flatMap((w) => {
    const { length, thick, slab } = along(w)
    const y0 = WINDOW_HEAD - w.height
    const y1 = WINDOW_HEAD
    const part = (r: ReturnType<typeof slab>, a: number, b: number, mat: Material): Part => ({ ...r, y0: a, y1: b, mat, layer: 'fitting', room: w.room })
    const inwards = w.faces.startsWith('-') ? 1 : -1
    const f = 0.045
    const out = [
      part(slab(0, length, 0, 0.09), y0, y0 + f, 'frame'),
      part(slab(0, length, 0, 0.09), y1 - f, y1, 'frame'),
      part(slab(0, f, 0, 0.09), y0 + f, y1 - f, 'frame'),
      part(slab(length - f, f, 0, 0.09), y0 + f, y1 - f, 'frame'),
      // Stone sill, standing a little proud of the wall.
      part(slab(-0.03, length + 0.06, inwards * (thick / 4 + 0.036), thick / 2 - 0.018), y0, y0 + SILL, 'marble'),
    ]
    // Two sliding panes, one behind the other.
    const half = (length - 2 * f) / 2
    const s = 0.034
    for (const [from, off] of [[f, -0.018], [f + half - s / 2, 0.018]] as const) {
      const wide = half + s / 2
      out.push(
        part(slab(from, s, off, 0.028), y0 + f, y1 - f, 'frame'),
        part(slab(from + wide - s, s, off, 0.028), y0 + f, y1 - f, 'frame'),
        part(slab(from + s, wide - 2 * s, off, 0.028), y0 + f, y0 + f + s, 'frame'),
        part(slab(from + s, wide - 2 * s, off, 0.028), y1 - f - s, y1 - f, 'frame'),
        part(slab(from + s, wide - 2 * s, off, 0.006), y0 + f + s, y1 - f - s, 'glass'),
      )
    }
    out.push({ ...part(slab(length / 2 - 0.008, 0.016, inwards * 0.04, 0.018), (y0 + y1) / 2 - 0.06, (y0 + y1) / 2 + 0.06, 'metal'), fine: true })
    const room = type.rooms.find((r) => r.id === w.room)
    if (furnished && (room?.kind === 'bedroom' || room?.kind === 'living')) out.push(...curtains(type, w, room))
    return out
  })
}

/** A curtain at each side of a window, down to the floor unless furniture stands below. */
function curtains(type: UnitType, w: UnitType['windows'][number], room: UnitType['rooms'][number]): Part[] {
  const { length, thick, slab } = along(w)
  const runX = w.wallAxis === 'x'
  const start = runX ? w.x : w.z
  const [low, high] = runX ? [room.x, room.x + room.w] : [room.z, room.z + room.d]
  // As far past the window as the wall goes.
  const first = Math.max(-0.12, low + 0.01 - start)
  const last = Math.min(length + 0.12, high - 0.01 - start)
  const wide = Math.min(0.36, length * 0.27)
  const off = (w.faces.startsWith('-') ? 1 : -1) * (thick / 2 + 0.07)
  const hang = (from: number): Part => {
    const place = slab(from, wide, off, 0.1)
    const below = type.furniture.some((f) => (f.kind === 'bed' || f.kind === 'desk' || f.kind === 'bedside') && overlapArea(roomRect(f), roomRect(place)) > EPS)
    return { ...place, y0: below ? 1.08 : 0.03, y1: 2.36, mat: 'curtain', layer: 'fitting', room: room.id, shape: 'folds' }
  }
  const rod = slab(first, last - first, off, 0.024)
  const end = (from: number): Part => ({ ...slab(from, 0.045, off, 0.045), y0: 2.335, y1: 2.38, mat: 'darkWood', layer: 'fitting', room: room.id, shape: 'ball', fine: true })
  return [hang(first), hang(last - wide), { ...rod, y0: 2.346, y1: 2.37, mat: 'darkWood', layer: 'fitting', room: room.id }, end(first), end(last - 0.045)]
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
    const timber = door.type === 'D4' ? 'frame' : 'oak'
    const frame = [
      part(slab(0, f, 0, t), 0, door.height, timber),
      part(slab(length - f, f, 0, t), 0, door.height, timber),
      part(slab(f, length - 2 * f, 0, t), door.height - f, door.height, timber),
    ]
    if (door.type === 'D4') {
      const q = length / 4
      return [
        ...frame,
        ...[0, length - q].flatMap((a) => [
          part(slab(a + f, q - 2 * f, 0, 0.01), f, door.height - f, 'glass'),
          part(slab(a, q, 0, 0.05), FLOOR_T, f, 'frame'),
          part(slab(a === 0 ? q - f : a, f, 0, 0.05), f, door.height - f, 'frame'),
          { ...part(slab(a === 0 ? q - f / 2 - 0.01 : a + f / 2 - 0.01, 0.02, 0, 0.085), 0.92, 1.22, 'metal'), fine: true },
        ]),
      ]
    }
    const leafT = 0.04
    const front = door.connects.includes('common')
    const runX = door.wallAxis === 'x'
    const start = runX ? door.x : door.z
    const hingeLow = !door.hinge || Math.abs((runX ? door.hinge.x : door.hinge.z) - start) < length / 2
    if (front || !door.hinge || !door.swingInto) {
      const leaf = slab(f, length - 2 * f, 0, leafT)
      return [...frame, part(leaf, FLOOR_T, door.height - f, 'door'), ...handles(leaf, runX, !hingeLow)]
    }
    // Inner doors stand open at a right angle, against the hinge side.
    const room = type.rooms.find((r) => r.id === door.swingInto)!
    const across = hingeLow ? start + 0.015 : start + length - leafT - 0.015
    const wallLow = runX ? door.z : door.x
    const wallHigh = wallLow + thick
    const intoLow = (runX ? room.z + room.d / 2 : room.x + room.w / 2) < wallLow
    const reach = length - 2 * f
    const from = intoLow ? wallLow - reach : wallHigh
    const leaf = runX ? { x: across, z: from, w: leafT, d: reach } : { x: from, z: across, w: reach, d: leafT }
    return [...frame, part(leaf, FLOOR_T + 0.005, door.height - f, 'door'), ...handles(leaf, !runX, intoLow)]
  })
}

/** A bronze lever with a round plate, and the keyhole below it, on both faces of a door leaf near its free edge. */
function handles(leaf: { x: number; z: number; w: number; d: number }, runX: boolean, freeLow: boolean): Part[] {
  const [from, length, mid, t] = runX ? [leaf.x, leaf.w, leaf.z + leaf.d / 2, leaf.d] : [leaf.z, leaf.d, leaf.x + leaf.w / 2, leaf.w]
  const free = freeLow ? from + 0.065 : from + length - 0.065
  const piece = (a: number, len: number, off: number, thick: number, y0: number, y1: number, shape?: Part['shape']): Part => ({
    ...(runX ? { x: a, z: mid + off - thick / 2, w: len, d: thick } : { x: mid + off - thick / 2, z: a, w: thick, d: len }),
    y0, y1, mat: 'bronze', layer: 'fitting', shape,
  })
  return [-1, 1].flatMap((side) => [
    piece(free - 0.026, 0.052, side * (t / 2), 0.018, 1.004, 1.056, 'ball'),
    piece(free - 0.023, 0.046, side * (t / 2), 0.016, 0.907, 0.953, 'ball'),
    piece(free - 0.009, 0.018, side * (t / 2 + 0.025), 0.045, 1.021, 1.039),
    { ...piece(freeLow ? free - 0.009 : free - 0.121, 0.13, side * (t / 2 + 0.045), 0.016, 1.021, 1.041, 'soft'), radius: 0.007 },
  ])
}

/** Light switches beside each door, wherever there is bare wall for them. */
function switches(type: UnitType): Part[] {
  const walls = wallParts(type).filter((p) => p.y0 === 0 && p.y1 === CEILING).map(roomRect)
  return type.doors.flatMap((door) => {
    const { length, thick, slab } = along(door)
    if (thick < EPS) return []
    return [-1, 1].flatMap((side) => {
      for (const a of [length + 0.13, -0.27]) {
        const back = roomRect(slab(a - 0.02, 0.18, 0, thick))
        const behind = walls.reduce((sum, w) => sum + overlapArea(w, back), 0)
        const front = roomRect(slab(a, 0.14, side * (thick / 2 + 0.05), 0.02))
        const room = type.rooms.find((r) => overlapArea(roomRect(r), front) > 0.99 * 0.14 * 0.02)
        const blocked = type.furniture.some((f) => overlapArea(roomRect(f), front) > EPS && f.kind !== 'rug')
        if (!room || room.kind === 'toilet' || blocked || behind < 0.98 * 0.18 * thick) continue
        const off = side * (thick / 2 + 0.005)
        return [
          { ...slab(a, 0.14, off, 0.012), y0: 1.18, y1: 1.27, mat: 'plate' as const, layer: 'fitting' as const, room: room.id, fine: true },
          { ...slab(a + 0.015, 0.11, off + side * 0.007, 0.004), y0: 1.195, y1: 1.255, mat: 'tray' as const, layer: 'fitting' as const, room: room.id, fine: true },
        ]
      }
      return []
    })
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

function builtIns(type: UnitType, furnished: boolean): Part[] {
  const out: Part[] = !furnished ? [] : type.recesses.flatMap((r) =>
    furnitureParts({
      id: r.id, kind: 'wardrobe', room: r.room, x: r.x, z: r.z, w: r.w, d: r.d,
      // A recess faces outwards on the drawing; its doors open into the room.
      faces: ({ '-x': '+x', '+x': '-x', '-z': '+z', '+z': '-z' } as const)[r.faces],
    }),
  )
  // Tiled splashback behind the worktops, stopping at windows, with wall cabinets where there is room.
  const windows = type.windows.map((w) => grow(roomRect(w), 0.05))
  for (const c of type.furniture.filter((f) => f.kind === 'counter')) {
    const against = (t: number) =>
      roomRect({
        '+z': { x: c.x, z: c.z, w: c.w, d: t },
        '-z': { x: c.x, z: c.z + c.d - t, w: c.w, d: t },
        '+x': { x: c.x, z: c.z, w: t, d: c.d },
        '-x': { x: c.x + c.w - t, z: c.z, w: t, d: c.d },
      }[c.faces])
    for (const r of fillRects([against(0.012)], windows)) if (Math.max(r.maxX - r.minX, r.maxZ - r.minZ) > 0.15) out.push({ ...toXZ(r), y0: 0.86, y1: 1.5, mat: 'splash', layer: 'fitting', room: c.room })
    const alongX = c.faces === '+z' || c.faces === '-z'
    const length = alongX ? c.w : c.d
    if (!furnished || length < 1.5) continue
    const clear = type.windows.map((v) => grow(roomRect(v), v.wallAxis === 'x' ? 0.05 : 0.5, v.wallAxis === 'x' ? 0.5 : 0.05))
    for (const r of fillRects([against(0.33)], clear)) {
      const [w, d] = [r.maxX - r.minX, r.maxZ - r.minZ]
      if ((alongX ? w : d) > 0.4 && (alongX ? d : w) > 0.32) out.push(...wallCabinet({ x: r.minX, z: r.minZ, w, d, faces: c.faces, room: c.room }))
    }
  }
  return out
}

/** Everything inside one flat, from floor to ceiling: with example furniture, or empty with its fittings only. */
export function interiorParts(type: UnitType, furnished = true): Part[] {
  return [
    ...wallParts(type),
    ...finishes(type, furnished),
    ...(furnished ? wallpaper(type) : []),
    ...windowParts(type, furnished),
    ...doorParts(type),
    ...switches(type),
    ...railingParts(type),
    ...builtIns(type, furnished),
    ...shownFurniture(type, furnished).flatMap((f) => furnitureParts(f, furnished)),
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
    // A model cannot be sliced: it stays whole or goes.
    if (p.model) return p.y1 > height + 0.05 ? [] : [p]
    if (p.y1 <= height) return [p]
    if (p.layer !== 'wall') return [{ ...p, y1: height }]
    return [
      { ...p, y1: height - 0.01 },
      { ...p, y0: height - 0.01, y1: height, mat: 'cap' as const },
    ]
  })
}

/** Where furniture stands, and how high the floor or rug under it is: for a soft shadow round its foot. */
export function contactShadows(type: UnitType, furnished = true): { rect: Rect; y: number }[] {
  const shown = shownFurniture(type, furnished)
  const rugs = shown.filter((f) => f.kind === 'rug').map(roomRect)
  return shown.filter(isSolidFurniture).map((f) => {
    const rect = roomRect(f)
    return { rect, y: rugs.some((r) => overlapArea(r, rect) > 0) ? 0.029 : 0.0145 }
  })
}

/** Plan rectangles that stop a person: walls, windows, railings, glass, cupboards and the furniture that is shown. */
export function solidRects(type: UnitType, furnished = true): Rect[] {
  return [
    ...wallParts(type).filter((p) => p.y0 < 1.8).map(roomRect),
    ...(furnished ? type.recesses.map(roomRect) : []),
    ...type.doors.filter((d) => d.connects.includes('common')).map(roomRect),
    ...fixedPanels(type),
    ...shownFurniture(type, furnished).filter(isSolidFurniture).map(roomRect),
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

/** Small lamps sorted by room, and which of them, from and up to, each room has. */
export function lampsByRoom(rooms: readonly Lamp[], small: readonly Lamp[]): { lamps: Lamp[]; ranges: [number, number][] } {
  const lamps: Lamp[] = []
  const ranges = rooms.map((r): [number, number] => {
    const from = lamps.length
    lamps.push(...small.filter((l) => l.room === r.room))
    return [from, lamps.length]
  })
  return { lamps, ranges }
}

/** Height and strength of the small warm lamps that belong to a piece of furniture. */
const ACCENTS: Partial<Record<UnitType['furniture'][number]['kind'], { y: number; power: number }>> = {
  bedside: { y: 0.76, power: 1 },
  lamp: { y: 1.22, power: 1.7 },
  dining: { y: 1.6, power: 1.5 },
  'tv-unit': { y: 1.25, power: 1.1 },
  desk: { y: 1.05, power: 0.7 },
  basin: { y: 1.4, power: 0.9 },
}

/** Lamps on tables and beside beds. They make warm pools of light on the walls near them, by day as well. */
export function accentLamps(type: UnitType): Lamp[] {
  return type.furniture.flatMap((f) => {
    const a = ACCENTS[f.kind]
    if (!a) return []
    return [{ room: f.room, rect: roomRect(type.rooms.find((r) => r.id === f.room)!), x: f.x + f.w / 2, z: f.z + f.d / 2, ...a }]
  })
}
