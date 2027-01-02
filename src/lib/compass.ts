// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Compass, Slot } from '../data/schema'

const NAMES: Compass[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const TURN: Record<Slot['side'], number> = { back: 0, left: 90, front: 180, right: 270 }

export function sideFacing(side: Slot['side'], roadBearing: number): Compass {
  return NAMES[Math.round(((roadBearing + TURN[side]) % 360) / 45) % 8]!
}

export function worldToBearing(x: number, z: number, roadBearing: number): number {
  return (((roadBearing + (Math.atan2(-x, z) * 180) / Math.PI) % 360) + 360) % 360
}

export const compassPoint = (bearing: number): Compass => NAMES[Math.round(bearing / 45) % 8]!

export function bearingToWorld(bearing: number, roadBearing: number): [number, number] {
  const a = ((bearing - roadBearing) * Math.PI) / 180
  return [-Math.sin(a), Math.cos(a)]
}
