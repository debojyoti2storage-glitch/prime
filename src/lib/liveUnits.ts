// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { units, unitsFile } from '../data'
import type { Status, Unit } from '../data/schema'

export interface Prices {
  pricePerSqft: number
  flatPrices: Record<string, number>
}

export function readPrices(text: string | null): Prices | null {
  try {
    const { pricePerSqft, flatPrices } = JSON.parse(text ?? '') as Partial<Prices>
    return typeof pricePerSqft === 'number' && flatPrices ? { pricePerSqft, flatPrices } : null
  } catch {
    return null
  }
}

export function liveUnits(statuses: Record<string, Status>, prices: Prices | null): Unit[] {
  return units.map((u) => {
    const own = prices?.flatPrices[u.id]
    const area = unitsFile.superBuiltUpArea[u.type]
    const price = u.price === null || !prices ? u.price : (own ?? (area ? Math.round(area * prices.pricePerSqft) : null))
    return { ...u, price, status: statuses[u.id] ?? u.status }
  })
}

export function rateNote({ id, type, price }: Unit, prices: Prices | null): string | null {
  const area = unitsFile.superBuiltUpArea[type]
  if (!prices || !area || typeof price !== 'number' || prices.flatPrices[id]) return null
  return `₹${prices.pricePerSqft.toLocaleString('en-IN')} × ${area.toLocaleString('en-IN')} sq ft super built-up area`
}
