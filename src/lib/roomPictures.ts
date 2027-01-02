// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Room, UnitType } from '../data/schema'
import type { Vec2 } from './geometry'

export interface Spot extends Vec2 {
  look: number
}

const SPOTS: Record<string, Record<string, Spot>> = {
  '3BHK': {
    living: { x: 10.52, z: 3.9, look: -36 },
    kitchen: { x: 6.44, z: 1.47, look: 47 },
    bed1: { x: 1.79, z: 2.68, look: 0 },
    bed2: { x: 1.79, z: 4.16, look: 169 },
    bed3: { x: 6.14, z: 4.92, look: 138 },
    verandah: { x: 9.29, z: 0.6, look: 7 },
  },
  '2BHK': {
    living: { x: 7.9, z: 0.49, look: -124 },
    kitchen: { x: 5.2, z: 1.34, look: -43 },
    bed1: { x: 2.69, z: 1.72, look: -86 },
    bed2: { x: 3.83, z: 4.01, look: -130 },
    verandah: { x: 0.69, z: 4.74, look: -83 },
  },
}

export const spotsOf = (type: UnitType): Record<string, Spot> => SPOTS[type.id] ?? {}

export const firstLook = ({ look }: Spot): Vec2 => ({ x: Math.sin((look * Math.PI) / 180), z: -Math.cos((look * Math.PI) / 180) })

export function exitsOf(type: UnitType, roomId: string): (Vec2 & { id: string; to: Room[] })[] {
  const links = [...type.doors, ...type.openings]
  const beyond = (id: string, seen: Set<string>): string[] => {
    if (seen.has(id)) return []
    seen.add(id)
    if (spotsOf(type)[id]) return [id]
    if (type.rooms.find((r) => r.id === id)?.kind !== 'passage') return []
    return links.filter((l) => l.connects.includes(id)).flatMap((l) => l.connects.flatMap((c) => beyond(c, seen)))
  }
  return links
    .filter((l) => l.connects.includes(roomId))
    .map((l) => {
      const ids = l.connects.flatMap((c) => beyond(c, new Set([roomId])))
      return { id: l.id, x: l.x + l.w / 2, z: l.z + l.d / 2, to: type.rooms.filter((r) => ids.includes(r.id)) }
    })
    .filter((e) => e.to.length > 0)
}

const CLOSEST = 35
const WIDEST = 95
export const zoomed = (angle: number, factor: number): number => Math.min(WIDEST, Math.max(CLOSEST, angle * factor))
