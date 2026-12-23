import type { Compass, Status } from '../data/schema'

const LAKH = 1_00_000
const CRORE = 1_00_00_000

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

/** ₹ 85.5 lakh, ₹ 1.2 crore, ₹ 95,000 — Indian style. */
export function formatINR(rupees: number | null): string {
  if (rupees === null) return 'Price on request'
  if (rupees >= CRORE) return `₹ ${trim(rupees / CRORE, 2)} crore`
  if (rupees >= LAKH) return `₹ ${trim(Math.floor(rupees / 1000) / 100, 2)} lakh`
  return `₹ ${rupees.toLocaleString('en-IN')}`
}

export function formatSqft(sqft: number | null): string {
  if (sqft === null) return 'To be confirmed'
  return `${Math.round(sqft).toLocaleString('en-IN')} sq ft`
}

export function formatSqm(sqft: number): string {
  return `${(sqft / 10.7639).toFixed(1)} m²`
}

/** 3.175 → "10′ 5″" (feet and inches, as Indian buyers usually read room sizes). */
export function formatFeetInches(metres: number): string {
  const totalInches = Math.round(metres / 0.0254)
  const feet = Math.floor(totalInches / 12)
  const inches = totalInches % 12
  return `${feet}′ ${inches}″`
}

export function formatRoomSize(w: number, d: number): string {
  return `${formatFeetInches(w)} × ${formatFeetInches(d)}`
}

export const COMPASS_NAMES: Record<Compass, string> = {
  N: 'North',
  NE: 'North-east',
  E: 'East',
  SE: 'South-east',
  S: 'South',
  SW: 'South-west',
  W: 'West',
  NW: 'North-west',
}

export const STATUS_LABEL: Record<Status, string> = {
  available: 'Available',
  'on-hold': 'On hold',
  sold: 'Sold',
}

/** Icon characters so status never depends on colour alone. */
export const STATUS_ICON: Record<Status, string> = {
  available: '●',
  'on-hold': '◐',
  sold: '✕',
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`
}
