// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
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

const PART_LINE = 5.9
export function clipToPart(r: Rect, part: 1 | 2): Rect | null {
  const out = part === 1 ? { ...r, maxX: Math.min(r.maxX, PART_LINE) } : { ...r, minX: Math.max(r.minX, PART_LINE) }
  return out.maxX - out.minX > 1e-6 ? out : null
}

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
const SHADE = 0.45
export const WINDOW_HEAD = 2.25
export const PROUD = 0.05

export interface FacadeBox {
  unitId: string
  floor: number
  box: WorldBox
  bottom: number
  height: number
  lean?: { x: number; z: number }
  out?: { x: number; z: number }
  hood?: boolean
}
type Faces = '-x' | '+x' | '-z' | '+z'
const OUT: Record<Faces, { x: number; z: number }> = { '-x': { x: -1, z: 0 }, '+x': { x: 1, z: 0 }, '-z': { x: 0, z: -1 }, '+z': { x: 0, z: 1 } }
type FlatFacade = Omit<FacadeBox, 'unitId' | 'floor'>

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
        columns: type.columns.filter((c) => Math.max(c.w, c.d) <= 1).map(place),
      },
    ] as const
  }),
)

export const flatParts: { unit: number; box: WorldBox }[] = units.flatMap((u, unit) =>
  (u.part ? slotParts.get(u.position)!.halves[u.part - 1]! : slotParts.get(u.position)!.solid).map((box) => ({ unit, box })),
)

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
export const shadeBoxes = onEveryFlat('shades')

export const coreBoxes = floorPlate.massing.map((m) => ({ roof: m.roof, box: rectToWorld(roomRect(m)) }))

export const slabParts: WorldBox[] = [
  ...[...slotParts.values()].flatMap((p) => p.massing),
  ...coreBoxes.map((c) => c.box),
].map((b) => ({ ...b, w: b.w + 0.2, d: b.d + 0.2 }))

export const columnBoxes: WorldBox[] = [...slotParts.values()].flatMap((p) => p.columns)

export function unitCentre(index: number): [number, number, number] {
  const u = units[index]!
  const b = unitBoxes[index]!
  return [b.cx, elevation(u.floor) + FLOOR_H / 2, b.cz]
}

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
