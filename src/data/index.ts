/**
 * App-side access to the data files. The JSON is validated at build time
 * (scripts/validate-data.ts), so here it is only typed, never re-parsed.
 */
import projectJson from '../../data/project.json'
import unitTypesJson from '../../data/unit-types.json'
import unitsJson from '../../data/units.json'
import type { Project, Slot, Unit, UnitType, UnitTypesFile, UnitsFile } from './schema'

export const project = projectJson as unknown as Project
export const unitTypesFile = unitTypesJson as unknown as UnitTypesFile
export const unitsFile = unitsJson as unknown as UnitsFile

const ratePrice = (type: string): number | null => {
  const area = unitsFile.superBuiltUpArea[type]
  return area && unitsFile.pricePerSqft ? Math.round(area * unitsFile.pricePerSqft) : null
}

export const units: Unit[] = unitsFile.units.map((u) => ({ ...u, price: u.price === 'rate' ? ratePrice(u.type) : u.price }))
export const floorPlate = unitTypesFile.floorPlate

/** How the price was worked out, for flats sold at the general rate. */
export function rateNote({ price, type }: Unit): string | null {
  const [rate, area] = [unitsFile.pricePerSqft, unitsFile.superBuiltUpArea[type]]
  if (!rate || !area || price !== ratePrice(type)) return null
  return `₹${rate.toLocaleString('en-IN')} × ${area.toLocaleString('en-IN')} sq ft super built-up area`
}

export const isSampleData = unitsFile.sampleData || project.pricing.sampleData

const typeById = new Map<string, UnitType>(unitTypesFile.types.map((t) => [t.id, t]))
const slotById = new Map<string, Slot>(floorPlate.slots.map((s) => [s.id, s]))
const unitById = new Map<string, Unit>(units.map((u) => [u.id, u]))

export function getUnit(id: string | undefined): Unit | undefined {
  return id ? unitById.get(id) : undefined
}

export function getType(id: string): UnitType {
  const t = typeById.get(id)
  if (!t) throw new Error(`Unknown flat type ${id}`)
  return t
}

export function getSlot(id: string): Slot {
  const s = slotById.get(id)
  if (!s) throw new Error(`Unknown slot ${id}`)
  return s
}

export function isPlaceholder(path: string): boolean {
  return project.placeholders.includes(path)
}

export const floors: number[] = Array.from(
  { length: project.building.residentialFloors },
  (_, i) => i + 1,
)

/** True for a 1BHK made by dividing a 2BHK. There is no drawing of the two halves yet. */
export function isDivided(unit: Unit): boolean {
  return unit.part !== undefined
}

export function typeLabel(unit: Unit): string {
  return isDivided(unit) ? '1 BHK' : getType(unit.type).label
}

/** The proper name for a flat in a web address: "7c" and the older "703" both mean 7C. */
export function flatIdFrom(address: string | undefined): string | undefined {
  if (!address) return undefined
  const old = /^(\d{1,2})0([1-8])$/.exec(address)
  const id = old ? `${old[1]}${floorPlate.slots[Number(old[2]) - 1]!.id}` : address.toUpperCase()
  return unitById.has(id) ? id : undefined
}
