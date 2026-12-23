import type { Compass, Slot } from '../data/schema'

const NAMES: Compass[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
/** Degrees to add to the road's bearing for each side of the floor plate, clockwise from above. */
const TURN: Record<Slot['side'], number> = { back: 0, left: 90, front: 180, right: 270 }

/** Compass direction that one side of the block looks, given the bearing of its road side. */
export function sideFacing(side: Slot['side'], roadBearing: number): Compass {
  return NAMES[Math.round(((roadBearing + TURN[side]) % 360) / 45) % 8]!
}

/** World x and z of a compass bearing. The road side of the block is +z, so its bearing maps to (0, 1). */
export function bearingToWorld(bearing: number, roadBearing: number): [number, number] {
  const a = ((bearing - roadBearing) * Math.PI) / 180
  return [-Math.sin(a), Math.cos(a)]
}
