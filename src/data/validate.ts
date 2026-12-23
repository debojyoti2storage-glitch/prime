/**
 * Validates project.json, unit-types.json and units.json together.
 * Used by scripts/validate-data.ts (runs before every build) and by Vitest.
 * Returns a list of readable error messages; empty means the data is good.
 */
import type { ZodError } from 'zod'
import { sideFacing } from '../lib/compass'
import {
  ProjectSchema,
  UnitTypesFileSchema,
  UnitsFileSchema,
  type Project,
  type UnitTypesFile,
  type UnitsFile,
} from './schema'
import { overlapArea, rectArea, rectContains, rectsOverlap, roomRect, slotFootprint, transformRect, unreachableRooms, type Rect } from '../lib/geometry'

export interface RawData {
  project: unknown
  unitTypes: unknown
  units: unknown
}

export interface ValidData {
  project: Project
  unitTypes: UnitTypesFile
  units: UnitsFile
}

function zodMessages(file: string, error: ZodError, raw?: unknown): string[] {
  return error.issues.map((issue) => {
    let where = issue.path.length ? issue.path.join('.') : '(root)'
    // "units.12.price" means little to a reader; "flat 2E, price" does.
    if (issue.path[0] === 'units' && typeof issue.path[1] === 'number') {
      const id = (raw as { units: { id?: unknown }[] }).units[issue.path[1]]?.id
      if (typeof id === 'string') where = `flat ${id}, ${issue.path.slice(2).join('.') || 'entry'}`
    }
    return `${file} → ${where}: ${issue.message}`
  })
}

const near = (a: number, b: number, tol = 0.005) => Math.abs(a - b) <= tol

export function validateData(raw: RawData): { errors: string[]; data?: ValidData } {
  const errors: string[] = []

  const p = ProjectSchema.safeParse(raw.project)
  const t = UnitTypesFileSchema.safeParse(raw.unitTypes)
  const u = UnitsFileSchema.safeParse(raw.units)
  if (!p.success) errors.push(...zodMessages('data/project.json', p.error))
  if (!t.success) errors.push(...zodMessages('data/unit-types.json', t.error))
  if (!u.success) errors.push(...zodMessages('data/units.json', u.error, raw.units))
  if (!p.success || !t.success || !u.success) return { errors }

  const project = p.data
  const unitTypes = t.data
  const units = u.data
  const T = 'data/unit-types.json'
  const U = 'data/units.json'

  // ---- prices
  const byRate = units.units.filter((f) => f.price === 'rate')
  if (byRate.length && units.pricePerSqft === null) errors.push(`${U}: pricePerSqft is empty, but ${byRate.length} flats have the price "rate"`)
  for (const type of new Set(byRate.map((f) => f.type)))
    if (!units.superBuiltUpArea[type]) errors.push(`${U}: ${type} flats have the price "rate", but superBuiltUpArea has no ${type}`)

  // ---- unit types
  const typeIds = new Set<string>()
  for (const type of unitTypes.types) {
    if (typeIds.has(type.id)) errors.push(`${T} → type "${type.id}" is defined twice`)
    typeIds.add(type.id)

    const roomIds = new Set<string>()
    for (const room of type.rooms) {
      const where = `${T} → ${type.id}.${room.id}`
      if (roomIds.has(room.id)) errors.push(`${where}: room id used twice`)
      roomIds.add(room.id)
      const covered = type.massing.reduce((sum, m) => sum + overlapArea(roomRect(m), roomRect(room)), 0)
      if (!near(covered, rectArea(roomRect(room)))) {
        errors.push(`${where}: room sticks out of the flat's outline (massing)`)
      }
      if (room.planDims) {
        const [a, b] = room.planDims
        const matches = (near(room.w, a) && near(room.d, b)) || (near(room.w, b) && near(room.d, a))
        if (!matches) {
          errors.push(
            `${where}: drawn size ${room.w} × ${room.d} m does not match the plan's ${a} × ${b} m`,
          )
        }
      }
      if (room.kind === 'verandah' && room.inCarpet) {
        errors.push(`${where}: verandahs must not be counted in carpet area (set inCarpet: false)`)
      }
    }
    for (let i = 0; i < type.rooms.length; i++) {
      for (let j = i + 1; j < type.rooms.length; j++) {
        const a = type.rooms[i]!
        const b = type.rooms[j]!
        if (rectsOverlap(roomRect(a), roomRect(b))) {
          errors.push(`${T} → ${type.id}: rooms "${a.id}" and "${b.id}" overlap`)
        }
      }
    }
  }

  // ---- doors: every space must be reachable from the front door
  for (const type of unitTypes.types) {
    const spaces = new Set(['common', ...type.rooms.map((r) => r.id)])
    for (const link of [...type.doors, ...type.openings]) {
      for (const space of link.connects) {
        if (!spaces.has(space)) errors.push(`${T} → ${type.id}.${link.id}: connects to unknown room "${space}"`)
      }
    }
    for (const w of type.windows) {
      if (!spaces.has(w.room)) errors.push(`${T} → ${type.id}.${w.id}: unknown room "${w.room}"`)
    }
    for (const item of type.furniture) {
      const room = type.rooms.find((r) => r.id === item.room)
      if (!room) errors.push(`${T} → ${type.id}.${item.id}: unknown room "${item.room}"`)
      else if (!rectContains(roomRect(room), roomRect(item))) {
        errors.push(`${T} → ${type.id}.${item.id}: stands outside its room (${item.room})`)
      }
    }
    for (const id of unreachableRooms(type)) {
      errors.push(`${T} → ${type.id}.${id}: cannot be reached from the front door`)
    }
  }

  // ---- floor plate
  const plate = unitTypes.floorPlate
  const plateRect = { minX: 0, minZ: 0, maxX: plate.width, maxZ: plate.depth }
  const slotIds = new Set<string>()
  const placed: { id: string; rect: Rect }[] = []
  for (const slot of plate.slots) {
    const where = `${T} → floorPlate.slots.${slot.id}`
    if (slotIds.has(slot.id)) errors.push(`${where}: slot letter used twice`)
    slotIds.add(slot.id)
    const type = unitTypes.types.find((x) => x.id === slot.type)
    if (!type) {
      errors.push(`${where}: unknown flat type "${slot.type}"`)
      continue
    }
    const rect = slotFootprint(slot, type)
    if (!rectContains(plateRect, rect)) errors.push(`${where}: flat falls outside the floor plate`)
    for (const m of type.massing) placed.push({ id: slot.id, rect: transformRect(slot, roomRect(m)) })
  }
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      if (placed[i]!.id !== placed[j]!.id && rectsOverlap(placed[i]!.rect, placed[j]!.rect)) {
        errors.push(`${T} → floorPlate: flats ${placed[i]!.id} and ${placed[j]!.id} overlap`)
      }
    }
    for (const box of [...plate.common, ...plate.massing]) {
      if (rectsOverlap(placed[i]!.rect, roomRect(box))) {
        errors.push(`${T} → floorPlate: flat ${placed[i]!.id} overlaps common area "${box.id}"`)
      }
    }
  }
  for (const box of plate.common) {
    const r = { minX: box.x, minZ: box.z, maxX: box.x + box.w, maxZ: box.z + box.d }
    if (!rectContains(plateRect, r)) errors.push(`${T} → floorPlate.common.${box.id}: outside the floor plate`)
  }

  if (project.building.flatsPerFloor !== plate.slots.length) {
    errors.push(
      `data/project.json → building.flatsPerFloor is ${project.building.flatsPerFloor} but the floor plate has ${plate.slots.length} flats`,
    )
  }

  // ---- units
  const seen = new Set<string>()
  for (const unit of units.units) {
    const where = `${U} → flat ${unit.id}`
    if (seen.has(unit.id)) errors.push(`${where}: listed twice`)
    seen.add(unit.id)
    if (unit.floor > project.building.residentialFloors) {
      errors.push(`${where}: floor ${unit.floor} is above the top floor (${project.building.residentialFloors})`)
    }
    const slot = plate.slots.find((s) => s.id === unit.position)
    if (!slot) {
      errors.push(`${where}: position "${unit.position}" is not a slot on the floor plate`)
      continue
    }
    const expectedId = `${unit.floor}${slot.id}${unit.part ?? ''}`
    if (unit.id !== expectedId) errors.push(`${where}: id should be "${expectedId}" for floor ${unit.floor}, position ${slot.id}`)
    if (unit.part) {
      if (slot.type !== '2BHK') errors.push(`${where}: only a 2BHK can be divided, but position ${slot.id} is a ${slot.type}`)
      if (unit.type !== '1BHK') errors.push(`${where}: half of a divided flat must have type "1BHK"`)
    } else {
      if (unit.type !== slot.type) errors.push(`${where}: type is "${unit.type}" but position ${slot.id} is a ${slot.type}`)
      if (unit.carpetArea === null || unit.verandahArea === null) errors.push(`${where}: carpetArea and verandahArea are missing`)
    }
    const facing = sideFacing(slot.side, project.orientation.roadBearing)
    if (unit.facing !== facing) errors.push(`${where}: facing should be "${facing}", because the road side faces ${project.orientation.roadBearing} degrees`)
    if (unit.mirrored !== slot.mirrored) errors.push(`${where}: mirrored should be ${slot.mirrored} for position ${slot.id}`)
  }
  for (let floor = 1; floor <= project.building.residentialFloors; floor++) {
    for (const slot of plate.slots) {
      const id = `${floor}${slot.id}`
      const whole = seen.has(id)
      const halves = [`${id}1`, `${id}2`].filter((half) => seen.has(half))
      if (whole && halves.length) errors.push(`${U}: flat ${id} is listed both whole and divided (${halves.join(', ')})`)
      else if (halves.length === 1) errors.push(`${U}: flat ${id} is divided, but only ${halves[0]} is listed`)
      else if (!whole && !halves.length) errors.push(`${U}: flat ${id} (floor ${floor}, position ${slot.id}) is missing`)
    }
  }
  if (project.offer && !unitTypes.types.some((t) => t.id === project.offer?.type)) {
    errors.push(`data/project.json → offer.type "${project.offer.type}" is not a flat type`)
  }

  return { errors, data: errors.length ? undefined : { project, unitTypes, units } }
}
