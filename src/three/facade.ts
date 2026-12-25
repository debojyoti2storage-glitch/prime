/**
 * What the outside of the eleven floors is built from: walls with real window openings, piers,
 * portal frames, sills, panes and pipes. Plain numbers only; facadeMaterials.ts paints them.
 * Finishes follow the developer's renders, shapes follow the photos of the block.
 */
import { floorPlate, getSlot, getType, units } from '../data'
import type { UnitType } from '../data/schema'
import { isLit } from '../lib/daylight'
import { roomRect, transformRect, type Rect } from '../lib/geometry'
import { fillRects, shell } from '../lib/interior'
import {
  FLOOR_H, PLATE_L, PLATE_W, PROUD, ROOF_LEVEL, SLAB, TOP_FLOOR, WINDOW_HEAD,
  clipToPart, coreBoxes, glassBoxes, railingBoxes, rectToWorld, repeatOnFlats, shadeBoxes, slabParts,
  type FacadeBox, type PlanPart, type WorldBox,
} from './layout'

const WALL_H = FLOOR_H - SLAB

/** How the plaster shader treats a part. `wall` is painted by its place on the building. */
export const FINISH = { wall: 0, underWindow: 1, white: 2, violet: 3, soffit: 4, tile: 5, cooler: 6, field: 7, recess: 8, door: 9 } as const
export type Finish = (typeof FINISH)[keyof typeof FINISH]

export interface PlasterBox extends FacadeBox {
  finish: Finish
  /** 1 where a balcony lamp is on in the evening. */
  lamp?: number
}
export interface WallBox extends PlasterBox {
  /** Index in `units`. */
  unit: number
}

/** A fixed number from 0 to 1 for a piece of text, so that the building looks the same on every visit. */
export function dice(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

const balconyLamp = (home: string) => (isLit(home, 900) && isLit(home, 901) ? 1 : 0)

const REVEAL = 0.2

/** Ducts with an open front. A closed one is a plain pier, part of the wall. */
const openDucts = (type: UnitType) => type.ducts.filter((d) => !d.closed)

/** Openings in the outer walls, with the height of the wall left below and where the opening ends. */
function openings(type: UnitType): { rect: Rect; sill: number; head: number }[] {
  const balcony = type.rooms.find((r) => r.kind === 'verandah')!
  const { faces } = type.balconies[0]!
  return [
    ...type.windows.map((w) => ({ rect: roomRect(w), sill: WINDOW_HEAD - w.height, head: WINDOW_HEAD })),
    ...type.doors
      .filter((d) => d.connects.includes(balcony.id))
      .map((d) => {
        const rect = roomRect(d)
        // The wide sliding door is drawn as a line; its opening reaches a little into the room.
        if (d.d === 0 && faces === '-z') rect.maxZ += REVEAL
        return { rect, sill: 0, head: d.height }
      }),
  ]
}

const typeWalls = (type: UnitType, open: boolean) => {
  const holes = open ? openings(type) : []
  const balconies = [...type.rooms.filter((r) => r.kind === 'verandah'), ...type.balconies].map(roomRect)
  const full = fillRects(shell(type), [...balconies, ...openDucts(type).map((d) => roomRect(d.outer)), ...holes.map((h) => h.rect)])
  return [
    ...full.map((rect) => ({ rect, bottom: 0, height: WALL_H, finish: FINISH.wall as Finish })),
    ...holes.filter((h) => h.sill > 0).map((h) => ({ rect: h.rect, bottom: 0, height: h.sill, finish: FINISH.underWindow as Finish })),
    ...holes.map((h) => ({ rect: h.rect, bottom: h.head, height: WALL_H - h.head, finish: FINISH.wall as Finish })),
  ]
}

function flatWalls(open: boolean): WallBox[] {
  const wallsOf = new Map([...new Set(floorPlate.slots.map((s) => s.type))].map((id) => [id, typeWalls(getType(id), open)]))
  return units.flatMap((u, unit) => {
    const slot = getSlot(u.position)
    return wallsOf.get(slot.type)!.flatMap(({ rect, ...rest }) => {
      const mine = u.part ? clipToPart(rect, u.part) : rect
      return mine ? [{ ...rest, unit, unitId: u.id, floor: u.floor, lamp: balconyLamp(u.id), box: rectToWorld(transformRect(slot, mine)) }] : []
    })
  })
}
/** Walls of every flat, open at windows, doors and balconies. These carry a flat's colour and take the clicks. */
export const wallBoxes = flatWalls(true)
/** The same without window openings, a quarter of the boxes, for the lighter look. */
export const plainWallBoxes = flatWalls(false)

/** Floors where one white portal ends and the next begins. */
export const PORTAL_STARTS = [1, 4, 8]
const PORTAL_OUT = 0.55
const UPRIGHT = 0.58

type Extra = { finish: Finish; only?: (floor: number) => boolean }
type LocalPart = PlanPart & { bottom: number; height: number } & Extra
const starts = (floor: number) => PORTAL_STARTS.includes(floor)
const ends = (floor: number) => floor === TOP_FLOOR || starts(floor + 1)

/** From the face of the wall at 0, on the side a balcony looks to: `a` along the wall, `out` away from it. */
const onFace = (faces: string, a: number, len: number, from: number, to: number): PlanPart =>
  faces === '-z' ? { x: a, z: -to, w: len, d: to - from } : { x: -to, z: a, w: to - from, d: len }

/** The violet piers and the white frame round the balconies, in one storey. `y0`..`y1` is that storey. */
function piersAndPortal(type: UnitType, y0: number, y1: number): LocalPart[] {
  const b = type.balconies[0]!
  const alongX = b.faces === '-z'
  const outline = roomRect(type.massing[0]!)
  const [from, to] = alongX ? [b.x, outline.maxX] : [b.z, outline.maxZ]
  const storey = { bottom: y0, height: y1 - y0 }
  const parts: LocalPart[] = []
  const left = alongX ? from - UPRIGHT - 0.02 : from
  const span = { ...onFace(b.faces, left, to - left, 0, PORTAL_OUT), finish: FINISH.white }
  if (alongX) parts.push({ ...onFace(b.faces, left, UPRIGHT, 0, PORTAL_OUT), ...storey, finish: FINISH.white })
  parts.push(
    { ...span, bottom: -SLAB, height: SLAB + 0.16, only: starts },
    { ...span, bottom: WALL_H - 0.34, height: 0.34, only: ends },
  )
  for (const d of openDucts(type)) {
    const front = d.outer.z < 0 || d.outer.x < 0
    const colour = front ? FINISH.violet : FINISH.field
    if (d.outer.w < 0.8) {
      parts.push({ ...d.outer, ...storey, finish: colour })
      continue
    }
    // Open to the outside on the photos: two thin piers with the pipes between them.
    const side = 0.13
    const zFace = d.outer.z < 0 ? d.outer.z : d.outer.z + d.outer.d - 0.25
    const zBack = d.outer.z < 0 ? d.outer.z + 0.3 : d.outer.z
    parts.push(
      { ...d.outer, w: side, ...storey, finish: colour },
      { ...d.outer, x: d.outer.x + d.outer.w - side, w: side, ...storey, finish: colour },
      { x: d.outer.x + side, w: d.outer.w - side * 2, z: zBack, d: d.outer.d - 0.3, ...storey, finish: FINISH.recess },
      { x: d.outer.x + side, w: d.outer.w - side * 2, z: zFace, d: 0.25, bottom: y0, height: 0.42, finish: colour },
    )
  }
  return parts
}

/** Piers, portals, sills and balcony edges that belong to one flat and lift with its floor. */
const flatTrim: PlasterBox[] = repeatOnFlats<Extra>((type) => {
  const balcony = type.rooms.find((r) => r.kind === 'verandah')!
  return [
    ...piersAndPortal(type, -SLAB, WALL_H),
    ...[...bays(type), ...closedPiers(type)].map((r) => ({ ...r, bottom: -SLAB, height: SLAB, finish: FINISH.wall })),
    ...type.windows.map((w) => ({ ...sill(w), bottom: WINDOW_HEAD - w.height - 0.05, height: 0.05, finish: FINISH.white })),
    { x: balcony.x, z: balcony.z, w: balcony.w, d: balcony.d, bottom: 0, height: 0.015, finish: FINISH.tile },
    { x: balcony.x, z: balcony.z, w: balcony.w, d: balcony.d, bottom: WALL_H - 0.03, height: 0.025, finish: FINISH.soffit },
  ]
})
  .filter((p) => !p.only || p.only(p.floor))
  // The ceiling of a balcony lifts with the floor above, so that a floor seen from above stays open.
  .map((p) => ({ ...p, lamp: balconyLamp(p.unitId), ...(p.finish === FINISH.soffit && { floor: p.floor + 1, bottom: p.bottom - FLOOR_H }) }))

/** The cupboard bays with their thin walls, as `shell` draws them. */
function bays(type: UnitType): PlanPart[] {
  return shell(type)
    .slice(type.massing.length, type.massing.length + type.recesses.length)
    .map((r) => ({ x: r.minX, z: r.minZ, w: r.maxX - r.minX, d: r.maxZ - r.minZ }))
}

/** The closed ducts, with the outer wall behind them. */
function closedPiers(type: UnitType): PlanPart[] {
  return type.ducts.filter((d) => d.closed).map((d) => ({ ...d.outer, d: d.outer.d + REVEAL }))
}

function sill(w: UnitType['windows'][number]): PlanPart {
  const side = 0.06
  const lip = 0.06
  const deep = 0.12
  switch (w.faces) {
    case '-x':
      return { x: w.x - lip, z: w.z - side, w: lip + deep, d: w.d + side * 2 }
    case '+x':
      return { x: w.x + w.w - deep, z: w.z - side, w: lip + deep, d: w.d + side * 2 }
    case '-z':
      return { x: w.x - side, z: w.z - lip, w: w.w + side * 2, d: lip + deep }
    case '+z':
      return { x: w.x - side, z: w.z + w.d - deep, w: w.w + side * 2, d: lip + deep }
  }
}

const everyFloor = Array.from({ length: TOP_FLOOR }, (_, i) => i + 1)
const grown = (b: WorldBox, by: number): WorldBox => ({ ...b, w: b.w + by, d: b.d + by })

/** Piers and portals end above the roof, as on the photos. Drawn once per slot, on the roof's level. */
const crown: PlasterBox[] = repeatOnFlats<Extra>((type) => [
  ...piersAndPortal(type, -SLAB, 0.3)
    .filter((p) => !p.only)
    .map((p) => (p.finish === FINISH.violet ? { ...p, height: SLAB + 1.3 } : p.finish === FINISH.white ? p : { ...p, height: SLAB })),
  ...type.balconies.map((b) => {
    const outline = roomRect(type.massing[0]!)
    const alongX = b.faces === '-z'
    const from = alongX ? b.x - UPRIGHT - 0.02 : b.z
    return { ...onFace(b.faces, from, (alongX ? outline.maxX : outline.maxZ) - from, 0, PORTAL_OUT), bottom: -SLAB, height: SLAB + 0.3, finish: FINISH.white }
  }),
  ...bays(type).map((r) => ({ ...r, bottom: -SLAB, height: SLAB, finish: FINISH.wall })),
  ...closedPiers(type).map((r) => ({ ...r, bottom: -SLAB, height: SLAB + 1.3, finish: FINISH.wall })),
])
  .filter((p) => p.floor === TOP_FLOOR)
  .map((p) => ({ ...p, unitId: '', floor: ROOF_LEVEL }))

/** Floor slabs: level with the walls, with a broad edge above the parking and at the roof. */
const slabs: PlasterBox[] = Array.from({ length: ROOF_LEVEL }, (_, i) => i + 1).flatMap((floor) =>
  slabParts.map((p) => {
    // slabParts reach 0.1 m past the walls on each side.
    if (floor === 1) return { unitId: '', floor, box: grown(p, 0.06), bottom: -0.42, height: 0.42, finish: FINISH.white }
    if (floor === ROOF_LEVEL) return { unitId: '', floor, box: grown(p, 0.1), bottom: -SLAB, height: SLAB, finish: FINISH.white }
    return { unitId: '', floor, box: grown(p, -0.188), bottom: -SLAB, height: SLAB, finish: FINISH.wall }
  }),
)

const cores: PlasterBox[] = everyFloor.flatMap((floor) =>
  coreBoxes.map(({ box }) => ({ unitId: '', floor, box: grown(box, -0.03), bottom: 0, height: WALL_H, finish: FINISH.field })),
)

/** Beam and kerb of each balcony, which the drawing data already holds. */
const kerbs: PlasterBox[] = shadeBoxes.filter((s) => !s.hood).map((s) => ({ ...s, finish: FINISH.white }))
export const hoodBoxes: PlasterBox[] = shadeBoxes.filter((s) => s.hood).map((s) => ({ ...s, finish: FINISH.white }))

/** Outdoor units of air conditioners on a few flats, so that the block looks lived in. Never on flats for sale. */
const coolers: PlasterBox[] = repeatOnFlats<Extra>((type) => {
  const front = type.balconies[0]!.faces === '-z'
  const at = front ? { x: 0.16, z: -0.34, w: 0.8, d: 0.3 } : { x: -0.34, z: 0.42, w: 0.3, d: 0.8 }
  return [{ ...at, bottom: 0.12, height: 0.56, finish: FINISH.cooler }]
}).filter((c) => units.find((u) => u.id === c.unitId)!.status === 'sold' && dice(`cooler ${c.unitId}`) < 0.3)

/** The oak door to each balcony, shut, just in front of the pane that `layout.ts` puts in every opening. */
const balconyDoors = (back: number): PlasterBox[] =>
  flatPanes(back)
    .filter((p) => p.bottom === 0)
    .map(({ unitId, floor, box, bottom, height }) => ({ unitId, floor, box, bottom, height, finish: FINISH.door, lamp: balconyLamp(unitId) }))

/** Everything on the outside that is not a flat's own wall. `detail` adds the small things. */
export const trimBoxes = (detail: boolean): PlasterBox[] => [
  ...slabs, ...cores, ...kerbs, ...crown, ...flatTrim, ...balconyDoors(detail ? 0.11 : -0.04), ...(detail ? coolers : []),
]

/** Rain and waste pipes in the open ducts, one length per floor. */
export const pipeBoxes: FacadeBox[] = repeatOnFlats((type) =>
  openDucts(type)
    .filter((d) => d.outer.w >= 0.8)
    .flatMap((d) =>
      [0.3, 0.62].map((a, i) => {
        const size = i ? 0.075 : 0.11
        return { x: d.outer.x + a, z: d.outer.z < 0 ? d.outer.z + 0.29 - size : d.outer.z + 0.21, w: size, d: size, bottom: -SLAB, height: FLOOR_H }
      }),
    ),
)

export const CURTAIN = { none: 0, pair: 1, drawn: 2, blind: 3 } as const
export interface Pane extends FacadeBox {
  curtain: number
  /** How far the curtain or blind is open, 0 to 1. */
  open: number
  seed: number
  /** Glows in the evening. */
  lit: boolean
}

function dress(name: string, lit: boolean) {
  const d = dice(`curtain ${name}`)
  return {
    curtain: d < 0.3 ? CURTAIN.none : d < 0.76 ? CURTAIN.pair : d < 0.89 ? CURTAIN.drawn : CURTAIN.blind,
    open: 0.35 + 0.5 * dice(`open ${name}`),
    seed: dice(`seed ${name}`),
    lit,
  }
}

/** Glass of every flat, `back` metres behind the face of a 0.2 m wall, and less in a thinner one. Below 0 it stands in front. */
const flatPanes = (back: number): Pane[] => glassBoxes.map((g, i) => {
  const o = g.out!
  const deep = Math.abs(o.x) * g.box.w + Math.abs(o.z) * g.box.d - PROUD
  // From the middle of the opening to its outer face, then back in.
  const shift = deep / 2 - (back > 0 ? back * Math.min(1, deep / 0.2) : back)
  const thin = 0.03
  const box = {
    cx: g.box.cx + o.x * shift,
    cz: g.box.cz + o.z * shift,
    w: o.x ? thin : g.box.w - PROUD,
    d: o.z ? thin : g.box.d - PROUD,
  }
  return { ...g, box, ...dress(`${g.unitId}/${i}`, isLit(g.unitId, i)) }
})

/** Windows of the lift lobbies and stairs; those lights stay on in the evening. */
const commonPanes: Pane[] = everyFloor.flatMap((floor) =>
  floorPlate.windows.map((w, i) => {
    const out = { x: w.x < PLATE_W / 2 ? -1 : 1, z: 0 }
    const b = rectToWorld(roomRect(w))
    return {
      unitId: '', floor, bottom: 0.9, height: 1.35, out,
      box: { ...b, cx: b.cx + out.x * (b.w / 2), w: 0.03 },
      curtain: CURTAIN.none, open: 1, seed: dice(`common ${floor}/${i}`), lit: true,
    }
  }),
)
export const paneBoxes: Pane[] = [...flatPanes(0.13), ...commonPanes]
/** Glass on the face of walls without openings. */
export const plainPaneBoxes: Pane[] = [...flatPanes(-0.02), ...commonPanes]
/** Every upright of the railings, but only half of the slanted bars. */
export const plainRailingBoxes: FacadeBox[] = railingBoxes.filter((r, i) => !r.lean || i % 2 === 0)

/**
 * Where the paint changes, as distances from the centre of the building: the plate is the same
 * on both sides of both axes. Read from the plan, so that paint and walls cannot drift apart.
 */
export const ZONES = (() => {
  const big = getType('3BHK')
  const small = getType('2BHK')
  const halfW = PLATE_W / 2
  const halfL = PLATE_L / 2
  const smallAt = floorPlate.slots.find((s) => s.id === 'B')!.origin
  const pier = closedPiers(big)[0]!
  const duct = openDucts(big).find((d) => d.outer.z < 0)!.outer
  const room = (t: UnitType) => t.rooms.find((r) => r.kind === 'verandah')!
  const smallX = halfW - smallAt[0]
  const smallZ = halfL - smallAt[1]
  return {
    endWall: halfW,
    roadWall: halfL,
    /** The 3 BHK blocks begin here; nearer the middle stand the 2 BHKs. */
    blockEdge: halfL - big.massing[0]!.d - 0.3,
    pierFrom: halfW - pier.x - pier.w,
    pierTo: halfW - pier.x,
    bandFrom: halfW - duct.x,
    roadBalconyX: halfW - room(big).x,
    roadBalconyZ: halfL - room(big).z - room(big).d,
    sideWall: smallX,
    sideBalconyX: smallX - room(small).x - room(small).w,
    sideBalconyZ: smallZ - room(small).z,
    notchWall: smallZ,
    bandLow: WINDOW_HEAD - Math.max(...big.windows.map((w) => w.height)),
    bandHigh: WINDOW_HEAD,
  }
})()
