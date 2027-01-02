// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { typeLabel } from '../data'
import type { Compass, Unit } from '../data/schema'
import { COMPASS_NAMES, STATUS_LABEL } from './format'

export interface Filters {
  type: 'all' | '1BHK' | '2BHK' | '3BHK'
  minFloor: number | null
  maxFloor: number | null
  maxPrice: number | null
  facing: 'all' | Compass
  availableOnly: boolean
}

export const NO_FILTERS: Filters = { type: 'all', minFloor: null, maxFloor: null, maxPrice: null, facing: 'all', availableOnly: false }

export function matchesFilters(u: Unit, f: Filters): boolean {
  if (f.type !== 'all' && u.type !== f.type) return false
  if (f.minFloor !== null && u.floor < f.minFloor) return false
  if (f.maxFloor !== null && u.floor > f.maxFloor) return false
  if (f.maxPrice !== null && typeof u.price === 'number' && u.price > f.maxPrice) return false
  if (f.facing !== 'all' && u.facing !== f.facing) return false
  return !f.availableOnly || u.status === 'available'
}

export function activeFilters(f: Filters): number {
  return [f.type !== 'all', f.minFloor !== null || f.maxFloor !== null, f.maxPrice !== null, f.facing !== 'all', f.availableOnly].filter(Boolean).length
}

export function matchingIds(units: Unit[], f: Filters): Set<string> | null {
  if (activeFilters(f) === 0) return null
  return new Set(units.filter((u) => matchesFilters(u, f)).map((u) => u.id))
}

export function withFloor(f: Filters, end: 'minFloor' | 'maxFloor', floor: number | null): Filters {
  const out = { ...f, [end]: floor }
  if (out.minFloor !== null && out.maxFloor !== null && out.minFloor > out.maxFloor) out.minFloor = out.maxFloor = floor
  return out
}

const LAKH = 100_000

export function budgetSteps(list: Pick<Unit, 'price'>[]): number[] {
  const prices = list.flatMap((u) => (typeof u.price === 'number' ? u.price : []))
  if (prices.length === 0) return []
  const [low, high] = [Math.min(...prices), Math.max(...prices)]
  const step = [1, 2, 5, 10, 25, 50, 100].map((n) => n * LAKH).find((s) => (high - low) / s <= 6) ?? 250 * LAKH
  const out: number[] = []
  for (let p = Math.ceil(low / step) * step; ; p += step) {
    out.push(p)
    if (p >= high) return out
  }
}

export function matchesSearch(u: Unit, query: string): boolean {
  const words = query.trim().toLowerCase().replace(/(\d)\s*bhk/g, '$1bhk').split(/\s+/).filter(Boolean)
  const known = [u.id, u.type, typeLabel(u), 'floor', COMPASS_NAMES[u.facing], STATUS_LABEL[u.status]].join(' ').toLowerCase().split(' ')
  return words.every((word) => (/^\d+$/.test(word) ? u.floor === Number(word) : known.some((k) => k.startsWith(word))))
}
