/**
 * Plan geometry shared by the 3D building, the 2D plan, tests and validation.
 *
 * Plan coordinates are metres, x across the building and z along it, with the
 * top of the typical floor drawing at z = 0 (same orientation as the PDF).
 * Each flat type is drawn once in its own local coordinates and placed on the
 * floor plate by a slot transform: mirror (x → -x), then rotate, then offset.
 */
import type { Room, Slot, UnitType } from '../data/schema'

export interface Vec2 {
  x: number
  z: number
}

export interface Rect {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
}

export function transformPoint(slot: Pick<Slot, 'origin' | 'rotation' | 'mirrored'>, p: Vec2): Vec2 {
  const mx = slot.mirrored ? -p.x : p.x
  const rad = (slot.rotation * Math.PI) / 180
  const cos = Math.round(Math.cos(rad))
  const sin = Math.round(Math.sin(rad))
  const rx = mx * cos - p.z * sin
  const rz = mx * sin + p.z * cos
  return { x: slot.origin[0] + rx, z: slot.origin[1] + rz }
}

/** From the floor plate back to a flat's own coordinates (undoes transformPoint). */
export function inverseTransformPoint(slot: Pick<Slot, 'origin' | 'rotation' | 'mirrored'>, p: Vec2): Vec2 {
  const back = transformPoint({ origin: [0, 0], rotation: ((360 - slot.rotation) % 360) as Slot['rotation'], mirrored: false }, {
    x: p.x - slot.origin[0],
    z: p.z - slot.origin[1],
  })
  return { x: slot.mirrored ? -back.x : back.x, z: back.z }
}

export function transformRect(slot: Pick<Slot, 'origin' | 'rotation' | 'mirrored'>, r: Rect): Rect {
  const a = transformPoint(slot, { x: r.minX, z: r.minZ })
  const b = transformPoint(slot, { x: r.maxX, z: r.maxZ })
  return {
    minX: Math.min(a.x, b.x),
    minZ: Math.min(a.z, b.z),
    maxX: Math.max(a.x, b.x),
    maxZ: Math.max(a.z, b.z),
  }
}

export function roomRect(room: Pick<Room, 'x' | 'z' | 'w' | 'd'>): Rect {
  return { minX: room.x, minZ: room.z, maxX: room.x + room.w, maxZ: room.z + room.d }
}

export function rectArea(r: Rect): number {
  return (r.maxX - r.minX) * (r.maxZ - r.minZ)
}

export function rectsOverlap(a: Rect, b: Rect, epsilon = 1e-6): boolean {
  return (
    a.minX < b.maxX - epsilon &&
    b.minX < a.maxX - epsilon &&
    a.minZ < b.maxZ - epsilon &&
    b.minZ < a.maxZ - epsilon
  )
}

export function rectContains(outer: Rect, inner: Rect, epsilon = 1e-6): boolean {
  return (
    inner.minX >= outer.minX - epsilon &&
    inner.minZ >= outer.minZ - epsilon &&
    inner.maxX <= outer.maxX + epsilon &&
    inner.maxZ <= outer.maxZ + epsilon
  )
}

export const SQFT_PER_SQM = 10.7639

/** Carpet area in m²: rooms marked inCarpet (verandahs excluded). */
export function carpetAreaSqm(type: UnitType): number {
  return type.rooms.filter((r) => r.inCarpet).reduce((sum, r) => sum + r.w * r.d, 0)
}

export function verandahAreaSqm(type: UnitType): number {
  return type.rooms.filter((r) => r.kind === 'verandah').reduce((sum, r) => sum + r.w * r.d, 0)
}

/** Footprint of a flat on the floor plate (plan metres). */
export function slotFootprint(slot: Slot, type: UnitType): Rect {
  return transformRect(slot, type.footprint)
}

/** Height of the finished floor of a residential floor above ground, metres. */
export function floorElevation(floor: number, groundFloorHeight: number, floorToFloor: number): number {
  return groundFloorHeight + (floor - 1) * floorToFloor
}

/** Area shared by two rectangles, m². */
export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)
  const d = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ)
  return w > 0 && d > 0 ? w * d : 0
}

/** Rooms that no chain of doors and openings links to the front door. */
export function unreachableRooms(type: Pick<UnitType, 'rooms' | 'doors' | 'openings'>): string[] {
  const reached = new Set(['common'])
  const links = [...type.doors, ...type.openings].map((l) => l.connects)
  for (let grew = true; grew; ) {
    grew = false
    for (const [a, b] of links) {
      if (reached.has(a) === reached.has(b)) continue
      reached.add(a).add(b)
      grew = true
    }
  }
  return type.rooms.map((r) => r.id).filter((id) => !reached.has(id))
}
