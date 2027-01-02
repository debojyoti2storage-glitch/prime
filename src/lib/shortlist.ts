// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { flatIdFrom } from '../data'
import type { Unit } from '../data/schema'

export const MAX_COMPARE = 3

export function toggled(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
}

export function flatsFromParam(param: string | null, max = Infinity): string[] {
  const ids = (param ?? '').split(',').flatMap((s) => flatIdFrom(s.trim()) ?? [])
  return [...new Set(ids)].slice(0, max)
}

export function similarAvailable(units: Unit[], unit: Unit, max = 3): Unit[] {
  const gap = (u: Unit) => Math.abs(u.floor - unit.floor)
  return units
    .filter((u) => u.id !== unit.id && u.type === unit.type && u.status === 'available')
    .sort((a, b) => gap(a) - gap(b))
    .slice(0, max)
}
