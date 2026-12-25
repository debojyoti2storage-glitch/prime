/** What the festive look adds to a flat, in the flat type's own plan coordinates. The bathrooms stay as they are. */
import type { UnitType } from '../data/schema'
import { ball, box, cyl, drape, isSolidFurniture, pillow, place, soft, type Piece } from '../lib/furniture'
import { overlapArea, roomRect } from '../lib/geometry'
import type { Lamp, Part } from '../lib/interior'

export interface FirTree {
  room: string
  x: number
  z: number
  /** Radius at the foot and height, metres. */
  r: number
  h: number
}
type V3 = [number, number, number]
export interface Garland {
  room: string
  from: V3
  to: V3
  /** How far the middle hangs down, or stands up if negative. */
  sag: number
  thick: number
  /** Points into the room. */
  out: { x: number; z: number }
  /** Baubles as well as lights. */
  baubles: boolean
}
export interface FestiveRoom {
  parts: Part[]
  trees: FirTree[]
  garlands: Garland[]
  /** Threads of small lights hanging in front of the windows. */
  threads: { room: string; at: V3; drop: number }[]
  wreaths: { room: string; at: V3; r: number; out: { x: number; z: number } }[]
  lamps: Lamp[]
  /** Gold stars on threads under the balcony rail; `y` is the rail. */
  hangers: { room: string; at: V3; drop: number; turn: number }[]
  poinsettias: { room: string; at: V3; s: number }[]
  planters: { room: string; at: V3 }[]
}

/** Potted plants make room for the trees. */
export const withoutPlants = (type: UnitType): UnitType => ({ ...type, furniture: type.furniture.filter((f) => f.kind !== 'plant') })

const SIZES = { living: [0.52, 0.46, 0.4, 0.35, 0.3], other: [0.28, 0.25, 0.22, 0.19] }
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high)

/** Each plant's place gets the largest tree that fits there. */
function treesOf(type: UnitType): FirTree[] {
  const solid = type.furniture.filter((f) => f.kind !== 'plant' && isSolidFurniture(f)).map(roomRect)
  return type.furniture.filter((f) => f.kind === 'plant').flatMap((f) => {
    const room = type.rooms.find((r) => r.id === f.room)!
    if (room.kind === 'toilet') return []
    const living = room.kind === 'living'
    const edge = roomRect(room)
    for (const r of living ? SIZES.living : SIZES.other) {
      const gap = r + 0.01
      const x = clamp(f.x + f.w / 2, edge.minX + gap, edge.maxX - gap)
      const z = clamp(f.z + f.d / 2, edge.minZ + gap, edge.maxZ - gap)
      const at = { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r }
      if (solid.every((s) => overlapArea(s, at) < 0.01)) return [{ room: room.id, x, z, r, h: living ? clamp(r * 4, 1.45, 1.95) : r * 4 }]
    }
    return []
  })
}

/** A bow of red ribbon, `s` metres wide, on something at `v` from the back. */
const bow = (u: number, v: number, y: number, s: number): Piece[] => [
  ...[-1, 1].map((k) => ({ ...soft(u + k * s * 0.27 - s * 0.24, v, s * 0.48, 0.05, y - s * 0.16, y + s * 0.2, 'berry', 0.024) })),
  ...[-1, 1].map((k) => soft(u + k * s * 0.14 - s * 0.085, v + 0.005, s * 0.17, 0.018, y - s * 0.85, y - s * 0.02, 'berry', 0.008)),
  { ...ball(u, v + 0.035, s * 0.2, y - s * 0.09, 'berry') },
]

/** Wrapped boxes with a ribbon, standing round the foot of a tree. */
function presents(t: FirTree, type: UnitType): Part[] {
  const room = roomRect(type.rooms.find((r) => r.id === t.room)!)
  const inward = { x: Math.sign((room.minX + room.maxX) / 2 - t.x) || 1, z: Math.sign((room.minZ + room.maxZ) / 2 - t.z) || 1 }
  const s = t.r / 0.5
  return ([[0.62, 0.2, 0.26, 0.17, 'berry'], [0.3, 0.62, 0.3, 0.13, 'tartan'], [0.58, 0.54, 0.17, 0.2, 'knitCream'], [0.05, 0.6, 0.18, 0.11, 'gold']] as const).flatMap(([a, b, size, high, mat]) => {
    const [w, h] = [size * s, high * s]
    const [x, z] = [t.x + inward.x * a * t.r * 1.05 - w / 2, t.z + inward.z * b * t.r * 1.05 - w / 2]
    const ribbon = mat === 'berry' || mat === 'tartan' ? 'gold' : 'berry'
    const part = (dx: number, dz: number, pw: number, pd: number, y0: number, y1: number, m: Part['mat']): Part => ({ x: x + dx, z: z + dz, w: pw, d: pd, y0, y1, mat: m, layer: 'furniture', room: t.room })
    return [
      part(0, 0, w, w, 0.03, 0.03 + h, mat),
      part(w * 0.43, -0.002, w * 0.14, w + 0.004, 0.03, 0.033 + h, ribbon),
      part(-0.002, w * 0.43, w + 0.004, w * 0.14, 0.03, 0.033 + h, ribbon),
      { ...part(w * 0.36, w * 0.36, w * 0.28, w * 0.28, 0.03 + h, 0.03 + h * 1.35, ribbon), shape: 'ball' as const },
    ]
  })
}

const candle = (u: number, v: number, y: number, h: number): Piece[] => [cyl(u, v, 0.075, y, y + 0.012, 'gold'), cyl(u, v, 0.05, y + 0.012, y + h, 'berry'), { ...ball(u, v, 0.02, y + h, 'glow'), y1: y + h + 0.04 }]

function dress(f: UnitType['furniture'][number]): Part[] {
  if (f.kind === 'bed')
    return place(f, (w, d) => [
      { ...drape(-0.02, d - 0.74, w + 0.04, 0.58, 0.2, 0.604, 'tartan'), rumple: 0.045 },
      pillow(w / 2 - 0.24, 0.48, 0.48, 0.15, 0.53, 0.83, 'tartan', 0.06),
      ...bow(w / 2, 0.115, 1.0, 0.3),
    ])
  if (f.kind === 'sofa')
    return place(f, (w, d) => [
      { ...drape(-0.01, d * 0.32, 0.24, 0.42, 0.2, 0.59, 'tartan'), rumple: 0.014 },
      pillow(w * 0.3, 0.36, 0.42, 0.16, 0.42, 0.81, 'berry', 0.07),
      pillow(w * 0.52, 0.34, 0.44, 0.16, 0.42, 0.83, 'tartan', 0.07),
    ])
  // A red lantern on the balcony table and a red cushion on the chair beside it.
  if (f.kind === 'side-table') return place(f, (w, d) => [{ ...cyl(w * 0.66, d * 0.36, 0.13, 0.62, 0.64, 'berry') }, cyl(w * 0.66, d * 0.36, 0.1, 0.64, 0.79, 'glow'), ...[0, 1, 2, 3].map((i) => box(w * 0.66 - 0.058 + (i % 2) * 0.104, d * 0.36 - 0.058 + (i >> 1) * 0.104, 0.012, 0.012, 0.64, 0.8, 'berry')), cyl(w * 0.66, d * 0.36, 0.15, 0.79, 0.86, 'berry', 0.25), cyl(w * 0.66, d * 0.36, 0.02, 0.86, 0.9, 'gold')])
  if (f.kind === 'chair' && f.style === 1) return place(f, (w, d) => [pillow(w / 2 - 0.19, d * 0.24, 0.38, 0.14, 0.45, 0.8, 'tartan', 0.06)])
  if (f.kind === 'dining') return place(f, (w, d) => [...candle(w / 2 - 0.27, d / 2, 0.763, 0.2), ...candle(w / 2 + 0.27, d / 2, 0.763, 0.15)])
  return []
}

/** A garland along the back of a piece: two corners of a thin box give its ends. */
function along(f: UnitType['furniture'][number], u0: number, u1: number, v: number, y: number, sag: number, thick: number, baubles: boolean): Garland {
  const [a, b] = place(f, (w) => [u0, u1].map((u) => box(u * w - 0.005, v - 0.005, 0.01, 0.01, y, y + 0.01, 'leaf'))) as [Part, Part]
  const out = { '+z': { x: 0, z: 1 }, '-z': { x: 0, z: -1 }, '+x': { x: 1, z: 0 }, '-x': { x: -1, z: 0 } }[f.faces]
  const p = (q: Part): V3 => [q.x + 0.005, y, q.z + 0.005]
  return { room: f.room, from: p(a), to: p(b), sag, thick, out, baubles }
}

export function festiveRoom(type: UnitType): FestiveRoom {
  const trees = treesOf(type)
  const indoors = type.windows.filter((w) => ['living', 'bedroom'].includes(type.rooms.find((r) => r.id === w.room)?.kind ?? ''))
  const garlands = type.furniture.flatMap((f) =>
    f.kind === 'bed' ? [along(f, 0.02, 0.98, 0.13, 0.97, -0.1, 0.075, true)]
    : f.kind === 'tv-unit' ? [along(f, 0.02, 0.98, 0.43, 0.5, 0, 0.07, true)]
    : f.kind === 'dining' ? [along(f, 0.24, 0.76, 0.68, 0.79, 0, 0.055, true)]
    : [],
  )
  for (const b of type.balconies) {
    const room = type.rooms.find((r) => r.kind === 'verandah')!
    const out = { '-z': { x: 0, z: 1 }, '+z': { x: 0, z: -1 }, '-x': { x: 1, z: 0 }, '+x': { x: -1, z: 0 } }[b.faces]
    const runX = b.w > b.d
    const [cx, cz] = [b.x + b.w / 2, b.z + b.d / 2]
    const n = 3
    for (let i = 0; i < n; i++) {
      const at = (t: number): V3 => (runX ? [b.x + b.w * t, 1.1, cz + out.z * 0.03] : [cx + out.x * 0.03, 1.1, b.z + b.d * t])
      garlands.push({ room: room.id, from: at(i / n + 0.01), to: at((i + 1) / n - 0.01), sag: 0.03, thick: 0.085, out, baubles: true })
    }
  }
  const balcony = type.balconies.flatMap((b) => {
    const room = type.rooms.find((r) => r.kind === 'verandah')!
    const edge = roomRect(room)
    const runX = b.w > b.d
    const out = { '-z': { x: 0, z: 1 }, '+z': { x: 0, z: -1 }, '-x': { x: 1, z: 0 }, '+x': { x: -1, z: 0 } }[b.faces]
    const long = runX ? b.w : b.d
    const on = (t: number, y: number, off: number): V3 => (runX ? [b.x + long * t, y, b.z + b.d / 2 + out.z * off] : [b.x + b.w / 2 + out.x * off, y, b.z + long * t])
    const stars = Array.from({ length: Math.round(long / 0.38) }, (_, i, all = Math.round(long / 0.38)) => ({ room: room.id, at: on((i + 0.5) / all, 1.0, 0.11), drop: [0.22, 0.36, 0.28][i % 3]!, turn: Math.atan2(out.x, out.z) }))
    // Poinsettias on the floor along the rail, where no furniture stands.
    const taken = [...type.furniture.filter((f) => f.room === room.id && f.kind !== 'plant').map(roomRect), ...trees.map((t) => ({ minX: t.x - t.r, maxX: t.x + t.r, minZ: t.z - t.r, maxZ: t.z + t.r }))]
    const spots: V3[] = []
    for (let d = 0.3; d < long - 0.25 && spots.length < 3; d += 0.1) {
      const at = on(d / long, 0.015, 0.29)
      const box = { minX: at[0] - 0.2, maxX: at[0] + 0.2, minZ: at[2] - 0.2, maxZ: at[2] + 0.2 }
      if (box.minX < edge.minX - 0.05 || box.minZ < edge.minZ - 0.05) continue
      if (taken.some((r) => overlapArea(r, box) > 1e-6) || spots.some((s) => Math.hypot(s[0] - at[0], s[2] - at[2]) < 0.48)) continue
      spots.push(at)
    }
    return [{ stars, pots: spots.map((at, i) => ({ room: room.id, at, s: i % 2 ? 0.5 : 0.62 })), planter: { room: room.id, at: on(runX ? 0.62 : 0.4, 2.02, 0.3) } }]
  })
  const threads = indoors.flatMap((w) => {
    const inward = { '-x': 1, '+x': -1, '-z': 1, '+z': -1 }[w.faces]
    const runX = w.wallAxis === 'x'
    const n = Math.max(4, Math.round((runX ? w.w : w.d) / 0.2))
    return Array.from({ length: n }, (_, i) => {
      const t = (i + 0.5) / n
      const at: V3 = runX ? [w.x + w.w * t, 2.28, w.z + w.d / 2 + inward * (w.d / 2 + 0.035)] : [w.x + w.w / 2 + inward * (w.w / 2 + 0.035), 2.28, w.z + w.d * t]
      return { room: w.room, at, drop: 0.75 + ((i * 7) % 5) * 0.14 }
    })
  })
  const wreaths = type.doors.filter((d) => d.connects.includes('common')).map((d) => {
    const room = type.rooms.find((r) => r.id === d.swingInto) ?? type.rooms[0]!
    const runX = d.wallAxis === 'x'
    const c = { x: d.x + d.w / 2, z: d.z + d.d / 2 }
    const out = runX ? { x: 0, z: Math.sign(room.z + room.d / 2 - c.z) } : { x: Math.sign(room.x + room.w / 2 - c.x), z: 0 }
    return { room: room.id, at: [c.x + out.x * (d.w / 2 + 0.05), 1.6, c.z + out.z * (d.d / 2 + 0.05)] as V3, r: 0.21, out }
  })
  return {
    parts: [...type.furniture.flatMap(dress), ...trees.filter((t) => t.r > 0.3).flatMap((t) => presents(t, type))],
    trees, garlands, threads, wreaths,
    hangers: balcony.flatMap((b) => b.stars), poinsettias: balcony.flatMap((b) => b.pots), planters: balcony.map((b) => b.planter),
    lamps: trees.map((t) => ({ room: t.room, rect: roomRect(type.rooms.find((r) => r.id === t.room)!), x: t.x, y: t.h * 0.45, z: t.z, power: t.h > 1.4 ? 1.7 : 0.8 })),
  }
}
