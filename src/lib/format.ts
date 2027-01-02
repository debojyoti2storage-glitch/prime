// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Compass, Status } from '../data/schema'
import { t } from './lang'

const LAKH = 1_00_000
const CRORE = 1_00_00_000

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

export function formatINR(rupees: number | null): string {
  if (rupees === null) return t('Price on request')
  if (rupees >= CRORE) return t('₹ {n} crore', { n: trim(rupees / CRORE, 2) })
  if (rupees >= LAKH) return t('₹ {n} lakh', { n: trim(Math.floor(rupees / 1000) / 100, 2) })
  return `₹ ${rupees.toLocaleString('en-IN')}`
}

export function formatSqft(sqft: number | null): string {
  if (sqft === null) return t('To be confirmed')
  return t('{n} sq ft', { n: Math.round(sqft).toLocaleString('en-IN') })
}

export function formatSqm(sqft: number): string {
  return t('{n} m²', { n: (sqft / 10.7639).toFixed(1) })
}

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
