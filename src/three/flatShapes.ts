// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { UnitType } from '../data/schema'
import { festiveRoom, withoutPlants } from '../festive/room'
import { cutAt, interiorParts, slabParts, type ModelName, type Part } from '../lib/interior'

export const CUT = 1.4

export function partsOf(type: UnitType, open: boolean, furnished: boolean, festive: boolean): Part[] {
  const all = festive ? [...interiorParts(withoutPlants(type)), ...festiveRoom(type).parts] : interiorParts(type, furnished)
  return open ? [...cutAt(all, CUT), ...slabParts(type)] : all
}

export const staying = (parts: Part[]): Part[] => parts.filter((p) => !p.standIn)
export const standingIn = (parts: Part[], here: { has(name: ModelName): boolean }): Part[] => parts.filter((p) => p.standIn && !here.has(p.standIn))
