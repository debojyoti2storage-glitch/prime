/**
 * World layout of the building, computed once from the data files.
 * World axes: x = plan x, z = plan z, y = up; the floor plate is centred on
 * the origin. The road and the main gate are at world +z, on the D/E side:
 * the site plan puts the lifts to the left of the stairs when seen from the road.
 */
import { floorPlate, getSlot, getType, project, units } from '../data'
import type { UnitType } from '../data/schema'
import { floorElevation, roomRect, slotFootprint, transformPoint, transformRect, type Rect } from '../lib/geometry'
import { fillRects, railingParts, shell } from '../lib/interior'

export const PLATE_W = floorPlate.width
export const PLATE_L = floorPlate.depth
export const SLAB = 0.2
export const FLOOR_H = project.building.floorToFloor
export const GROUND_H = project.building.groundFloorHeight
export const TOP_FLOOR = project.building.residentialFloors
/** Index used for the roof (lifts away with any floor view). */
export const ROOF_LEVEL = TOP_FLOOR + 1

export function elevation(floor: number): number {
  return floorElevation(floor, GROUND_H, FLOOR_H)
}

export const BUILDING_HEIGHT = elevation(ROOF_LEVEL)

export function toWorldX(planX: number): number {
  return planX - PLATE_W / 2
}
export function toWorldZ(planZ: number): number {
  return planZ - PLATE_L / 2
}

export interface WorldBox {
  cx: number
  cz: number
  w: number
  d: number
}

export function rectToWorld(r: Rect): WorldBox {
  return {
    cx: toWorldX((r.minX + r.maxX) / 2),
    cz: toWorldZ((r.minZ + r.maxZ) / 2),
    w: r.maxX - r.minX,
    d: r.maxZ - r.minZ,
  }
}

/**
 * Where a divided 2BHK is cut on the model: between the bedroom side (part 1) and the living-room
 * side (part 2). A guess until the developer gives a drawing; only the building view uses it.
 */
const PART_LINE = 5.9
export function clipToPart(r: Rect, part: 1 | 2): Rect | null {
  const out = part === 1 ? { ...r, maxX: Math.min(r.maxX, PART_LINE) } : { ...r, minX: Math.max(r.minX, PART_LINE) }
  return out.maxX - out.minX > 1e-6 ? out : null
}

/** Bounding box of each flat, in the same order as `units` (labels and camera). */
export const unitBoxes: WorldBox[] = units.map((u) => {
  const slot = getSlot(u.position)
  const type = getType(slot.type)
  if (!u.part) return rectToWorld(slotFootprint(slot, type))
  const parts = type.massing.flatMap((m) => clipToPart(roomRect(m), u.part!) ?? [])
  const whole = {
    minX: Math.min(...parts.map((r) => r.minX)),
    maxX: Math.max(...parts.map((r) => r.maxX)),
    minZ: Math.min(...parts.map((r) => r.minZ)),
    maxZ: Math.max(...parts.map((r) => r.maxZ)),
  }
  return rectToWorld(transformRect(slot, whole))
})

export type PlanPart = { x: number; z: number; w: number; d: number }
const SHADE = 0.45 // depth of the sunshades; dashed on the drawing, depth read by eye
export const WINDOW_HEAD = 2.25 // assumed: the drawing gives only window sizes
export const PROUD = 0.05

export interface FacadeBox {
  unitId: string
  floor: number
  box: WorldBox
  bottom: number
  height: number
  /** How far the top leans sideways, for the slanted railing bars. */
  lean?: { x: number; z: number }
  /** The way the wall behind it faces, in the world. */
  out?: { x: number; z: number }
  /** A sunshade, with a sloping top. */
  hood?: boolean
}
type Faces = '-x' | '+x' | '-z' | '+z'
const OUT: Record<Faces, { x: number; z: number }> = { '-x': { x: -1, z: 0 }, '+x': { x: 1, z: 0 }, '-z': { x: 0, z: -1 }, '+z': { x: 0, z: 1 } }
type FlatFacade = Omit<FacadeBox, 'unitId' | 'floor'>

/** Hood standing out from the wall above an opening. */
function shadeOver(o: PlanPart & { faces: Faces }): PlanPart {
  const side = 0.1
  switch (o.faces) {
    case '-x':
      return { x: o.x - SHADE, z: o.z - side, w: SHADE, d: o.d + side * 2 }
    case '+x':
      return { x: o.x + o.w, z: o.z - side, w: SHADE, d: o.d + side * 2 }
    case '-z':
      return { x: o.x - side, z: o.z - SHADE, w: o.w + side * 2, d: SHADE }
    case '+z':
      return { x: o.x - side, z: o.z + o.d, w: o.w + side * 2, d: SHADE }
  }
}

const slotParts = new Map(
  floorPlate.slots.map((slot) => {
    const type = getType(slot.type)
    const place = (r: PlanPart) => rectToWorld(transformRect(slot, roomRect(r)))
    const proud = (r: PlanPart) => {
      const b = place(r)
      return { ...b, w: b.w + PROUD, d: b.d + PROUD }
    }
    const balconyRooms = type.rooms.filter((r) => r.kind === 'verandah')
    // The balcony is left open: everything else, with cupboard bays and ducts, is solid. So is a duct that is closed all round.
    const solid = fillRects(shell(type), [...balconyRooms, ...type.balconies, ...type.ducts.filter((d) => !d.closed).map((d) => d.inner)].map(roomRect))
    const balconyDoors = type.doors.filter((d) => d.connects.includes(balconyRooms[0]?.id ?? ''))
    const zero = transformPoint(slot, { x: 0, z: 0 })
    const out = (faces: Faces) => {
      const p = transformPoint(slot, OUT[faces])
      return { x: p.x - zero.x, z: p.z - zero.z }
    }
    const glass: FlatFacade[] = [
      ...type.windows.map((w) => ({ box: proud(w), bottom: WINDOW_HEAD - w.height, height: w.height, out: out(w.faces) })),
      ...balconyDoors.map((d) => ({ box: proud(d), bottom: 0, height: d.height, out: out(type.balconies[0]!.faces) })),
    ]
    const railing: FlatFacade[] = railingParts(type).map((p) => {
      const top = p.lean && transformPoint(slot, p.lean)
      return { box: place(p), bottom: p.y0, height: p.y1 - p.y0, lean: top && { x: top.x - zero.x, z: top.z - zero.z } }
    })
    const shades: FlatFacade[] = [
      // Windows into the shafts and the balcony have none on the drawing.
      ...type.windows
        .filter((w) => !w.id.endsWith('-shaft') && !w.id.endsWith('-verandah'))
        .map((w) => ({ box: place(shadeOver(w)), bottom: WINDOW_HEAD + 0.03, height: 0.27, out: out(w.faces), hood: true })),
      ...type.balconies.flatMap((b) => [
        { box: place(shadeOver(b)), bottom: FLOOR_H - SLAB - 0.26, height: 0.26, out: out(b.faces), hood: true },
        { box: place(b), bottom: 2.5, height: FLOOR_H - SLAB - 2.5 },
        { box: place(b), bottom: 0, height: 0.1 },
      ]),
    ]
    return [
      slot.id,
      {
        massing: type.massing.map(place),
        solid: solid.map((r) => rectToWorld(transformRect(slot, r))),
        halves: ([1, 2] as const).map((part) =>
          solid.flatMap((r) => clipToPart(r, part) ?? []).map((r) => rectToWorld(transformRect(slot, r))),
        ),
        glass,
        railing,
        shades,
        // Anything longer than 1 m on the drawing is a wall or beam, not a stilt column.
        columns: type.columns.filter((c) => Math.max(c.w, c.d) <= 1).map(place),
      },
    ] as const
  }),
)

/** Solid parts of every flat, with the balcony left open. `unit` indexes `units`. */
export const flatParts: { unit: number; box: WorldBox }[] = units.flatMap((u, unit) =>
  (u.part ? slotParts.get(u.position)!.halves[u.part - 1]! : slotParts.get(u.position)!.solid).map((box) => ({ unit, box })),
)

/** Which half of a divided flat a window or railing belongs to: the one whose box it is closest to. */
function nearerHalf(index: number, part: WorldBox): number {
  const u = units[index]!
  const gap = (i: number) => {
    const b = unitBoxes[i]!
    return Math.max(Math.abs(part.cx - b.cx) - b.w / 2, Math.abs(part.cz - b.cz) - b.d / 2)
  }
  const other = units.findIndex((v) => v.floor === u.floor && v.position === u.position && v.part !== u.part)
  const [first, second] = u.part === 1 ? [index, other] : [other, index]
  return gap(first) <= gap(second) ? first : second
}

const onEveryFlat = (kind: 'glass' | 'railing' | 'shades'): FacadeBox[] =>
  units.flatMap((u, i) => {
    const parts = slotParts.get(u.position)![kind]
    const mine = u.part ? parts.filter(({ box }) => nearerHalf(i, box) === i) : parts
    return mine.map((part) => ({ ...part, unitId: u.id, floor: u.floor }))
  })

/** Draws extra parts in a flat type's own coordinates and repeats them on every flat of that type. */
export function repeatOnFlats<T extends object>(build: (type: UnitType) => (PlanPart & { bottom: number; height: number } & T)[]): (FacadeBox & T)[] {
  const perSlot = new Map(
    floorPlate.slots.map((slot) => [
      slot.id,
      build(getType(slot.type)).map(({ x, z, w, d, ...rest }) => ({ ...rest, box: rectToWorld(transformRect(slot, roomRect({ x, z, w, d }))) })),
    ]),
  )
  return units.flatMap((u, i) =>
    perSlot
      .get(u.position)!
      .filter(({ box }) => !u.part || nearerHalf(i, box) === i)
      .map((part) => ({ ...part, unitId: u.id, floor: u.floor }) as unknown as FacadeBox & T),
  )
}

export const glassBoxes = onEveryFlat('glass')
export const railingBoxes = onEveryFlat('railing')
/** Sunshades over the windows, and the beam and kerb of each balcony. */
export const shadeBoxes = onEveryFlat('shades')

export const coreBoxes = floorPlate.massing.map((m) => ({ roof: m.roof, box: rectToWorld(roomRect(m)) }))

/** Floor slab as rectangles. The two shafts stay open, as on the drawing. */
export const slabParts: WorldBox[] = [
  ...[...slotParts.values()].flatMap((p) => p.massing),
  ...coreBoxes.map((c) => c.box),
].map((b) => ({ ...b, w: b.w + 0.2, d: b.d + 0.2 }))

/** Stilt columns, at the column positions and sizes measured from the drawing. */
export const columnBoxes: WorldBox[] = [...slotParts.values()].flatMap((p) => p.columns)

/** Centre of a flat at mid-height of its floor, world coordinates. */
export function unitCentre(index: number): [number, number, number] {
  const u = units[index]!
  const b = unitBoxes[index]!
  return [b.cx, elevation(u.floor) + FLOOR_H / 2, b.cz]
}

/** Outward direction of a flat's main side, world xz unit vector. */
export function outwardDirection(side: 'front' | 'back' | 'left' | 'right'): [number, number] {
  switch (side) {
    case 'front':
      return [0, -1]
    case 'back':
      return [0, 1]
    case 'left':
      return [-1, 0]
    case 'right':
      return [1, 0]
  }
}
