/** The lines of a flat's 2D plan, turned the way the flat sits in the building. In metres, doors as SVG paths in centimetres. */
import { floorPlate } from '../data'
import type { Slot, UnitType } from '../data/schema'
import { roomRect, transformPoint, transformRect, type Rect } from './geometry'
import { CEILING, fillRects, wallParts } from './interior'

/** Centimetres per metre, so that text sizes in drawings stay sensible numbers. */
export const S = 100

export function planShapes(type: UnitType, slot: Slot) {
  const place = (r: { x: number; z: number; w: number; d: number }) => transformRect(slot, roomRect(r))
  const at = (x: number, z: number) => transformPoint(slot, { x, z })
  const doors = type.doors.flatMap((d) => {
    if (!d.hinge || !d.swingInto) return []
    const room = type.rooms.find((r) => r.id === d.swingInto)
    if (!room) return []
    const runX = d.wallAxis === 'x'
    const start = runX ? d.x : d.z
    const low = Math.abs((runX ? d.hinge.x : d.hinge.z) - start) < d.width / 2
    const hingeAt = low ? start : start + d.width
    const freeAt = low ? start + d.width : start
    const middle = runX ? room.z + room.d / 2 : room.x + room.w / 2
    const face = runX ? (middle < d.z ? d.z : d.z + d.d) : middle < d.x ? d.x : d.x + d.w
    const tip = face + Math.sign(middle - face) * d.width
    const h = runX ? at(hingeAt, face) : at(face, hingeAt)
    const open = runX ? at(hingeAt, tip) : at(tip, hingeAt)
    const shut = runX ? at(freeAt, face) : at(face, freeAt)
    const turn = (open.x - h.x) * (shut.z - h.z) - (open.z - h.z) * (shut.x - h.x) > 0 ? 1 : 0
    const r = d.width * S
    return [{ id: d.id, d: `M${h.x * S} ${h.z * S}L${open.x * S} ${open.z * S}A${r} ${r} 0 0 ${turn} ${shut.x * S} ${shut.z * S}` }]
  })
  return {
    walls: wallParts(type).filter((p) => p.y0 === 0 && p.y1 === CEILING).map(place),
    windows: type.windows.map(place),
    rails: type.balconies.map(place),
    sliding: type.doors.filter((d) => !d.hinge).map((d) => place({ ...d, x: d.x - (d.w ? 0 : 0.03), z: d.z - (d.d ? 0 : 0.03), w: d.w || 0.06, d: d.d || 0.06 })),
    doors,
  }
}

/** Walls around the stairs, lifts and lobbies: the solid parts of the core without its rooms, ways through and windows. */
export const coreWalls = (): Rect[] => fillRects(floorPlate.massing.map(roomRect), [...floorPlate.common, ...floorPlate.openings, ...floorPlate.windows].map(roomRect))

/** Edges of the steps of a staircase, as measured on the drawing: two flights of 1.25 m with 0.5 m between, landings of 1.25 m. */
export function stairSteps(r: Rect): { x0: number; x1: number; z: number }[] {
  const [flight, landing, step] = [1.25, 1.25, 0.25]
  const count = Math.round((r.maxZ - r.minZ - 2 * landing) / step) + 1
  return Array.from({ length: count }, (_, i) => r.minZ + landing + i * step).flatMap((z) => [
    { x0: r.minX, x1: r.minX + flight, z },
    { x0: r.maxX - flight, x1: r.maxX, z },
  ])
}
