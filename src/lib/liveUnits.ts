import { units, unitsFile } from '../data'
import type { Status, Unit } from '../data/schema'

/** What lies in the lock: the rate, and any flat with a price of its own, in rupees. */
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

/** The flats with the newest statuses, and with prices when the lock is open. */
export function liveUnits(statuses: Record<string, Status>, prices: Prices | null): Unit[] {
  return units.map((u) => {
    const own = prices?.flatPrices[u.id]
    const area = unitsFile.superBuiltUpArea[u.type]
    const price = u.price === null || !prices ? u.price : (own ?? (area ? Math.round(area * prices.pricePerSqft) : null))
    return { ...u, price, status: statuses[u.id] ?? u.status }
  })
}

/** How the price was worked out, for flats sold at the general rate. */
export function rateNote({ id, type, price }: Unit, prices: Prices | null): string | null {
  const area = unitsFile.superBuiltUpArea[type]
  if (!prices || !area || typeof price !== 'number' || prices.flatPrices[id]) return null
  return `₹${prices.pricePerSqft.toLocaleString('en-IN')} × ${area.toLocaleString('en-IN')} sq ft super built-up area`
}
