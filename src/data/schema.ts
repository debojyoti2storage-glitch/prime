// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { z } from 'zod'

const metres = z.number().finite()
const positiveMetres = z.number().finite().positive()

const phoneNumber = z.string().regex(/^\+\d{1,3}( ?\d){8,12}$/, 'write the number with its country code, e.g. "+91 98300 12345"')

export const CompassSchema = z.enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
export const StatusSchema = z.enum(['available', 'on-hold', 'sold'])
export const RoomKindSchema = z.enum([
  'living',
  'bedroom',
  'kitchen',
  'toilet',
  'verandah',
  'passage',
])


export const ProjectSchema = z.object({
  name: z.string().min(1),
  block: z.string().min(1),
  site: z.object({ url: z.string().regex(/^https:\/\/[^\s?#]*[^\s?#/]$/, 'write the full address, starting with https:// and without a / at the end').nullable() }),
  developer: z.object({ name: z.string().min(1), cin: z.string().nullable() }),
  address: z.object({
    line: z.string().min(1),
    locality: z.string().min(1),
    district: z.string().min(1),
    state: z.string().min(1),
    municipality: z.string().nullable(),
  }),
  building: z.object({
    residentialFloors: z.number().int().min(1).max(60),
    groundFloorUse: z.string().min(1),
    floorToFloor: positiveMetres,
    groundFloorHeight: positiveMetres,
    flatsPerFloor: z.number().int().positive(),
  }),
  orientation: z.object({
    roadBearing: z.number().min(0).lt(360),
    frontRoad: z.string().nullable(),
  }),
  contacts: z.object({
    phones: z.array(phoneNumber),
    whatsapp: phoneNumber.nullable(),
    email: z.string().email().nullable(),
  }),
  leads: z.object({
    endpoint: z.string().startsWith('https://', 'must start with https://').nullable(),
  }),
  bookings: z.object({ endpoint: z.string().startsWith('https://', 'must start with https://').nullable() }),
  offer: z
    .object({ show: z.boolean(), type: z.string().min(1), text: z.string().min(1), terms: z.string().min(1) })
    .nullable(),
  festive: z.object({ show: z.boolean(), until: z.iso.date() }),
  rera: z.object({
    number: z.string().nullable(),
    validUntil: z.iso.date().nullable(),
    authority: z.string().min(1),
    website: z.string().url(),
  }),
  pricing: z.object({
    show: z.boolean(),
    currency: z.literal('INR'),
    sampleData: z.boolean(),
  }),
  placeholders: z.array(z.string()),
})


export const RoomSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: RoomKindSchema,
  x: metres,
  z: metres,
  w: positiveMetres,
  d: positiveMetres,
  planDims: z.tuple([positiveMetres, positiveMetres]).nullable(),
  inCarpet: z.boolean(),
})

const rectShape = { x: metres, z: metres, w: positiveMetres, d: positiveMetres }
const FacesSchema = z.enum(['-x', '+x', '-z', '+z'])

export const MassingSchema = z.object({ id: z.string().min(1), ...rectShape })

export const DoorSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['D1', 'D2', 'D3', 'D4']),
  wallAxis: z.enum(['x', 'z']),
  x: metres,
  z: metres,
  w: z.number().nonnegative(),
  d: z.number().nonnegative(),
  width: positiveMetres,
  height: positiveMetres,
  hinge: z.object({ x: metres, z: metres }).nullable(),
  connects: z.tuple([z.string(), z.string()]),
  swingInto: z.string().nullable(),
})

export const OpeningSchema = z.object({
  id: z.string().min(1),
  x: metres,
  z: metres,
  w: z.number().nonnegative(),
  d: z.number().nonnegative(),
  connects: z.tuple([z.string(), z.string()]),
})

export const WindowSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['W1', 'W2', 'W3', 'W4']),
  wallAxis: z.enum(['x', 'z']),
  ...rectShape,
  width: positiveMetres,
  height: positiveMetres,
  room: z.string().min(1),
  faces: FacesSchema,
})

export const FurnitureSchema = z.object({
  id: z.string().min(1),
  kind: z.enum([
    'bed',
    'bedside',
    'wardrobe',
    'desk',
    'chair',
    'sofa',
    'armchair',
    'coffee-table',
    'tv-unit',
    'dining',
    'lamp',
    'side-table',
    'rug',
    'counter',
    'fridge',
    'wc',
    'basin',
    'shower',
    'plant',
    'picture',
  ]),
  room: z.string().min(1),
  ...rectShape,
  faces: FacesSchema,
  style: z.number().int().min(0).max(3).optional(),
})

export const UnitTypeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  bedrooms: z.number().int().positive(),
  bathrooms: z.number().int().positive(),
  footprint: z.object({ minX: metres, minZ: metres, maxX: metres, maxZ: metres }),
  rooms: z.array(RoomSchema).min(1),
  massing: z.array(MassingSchema).min(1),
  doors: z.array(DoorSchema).min(1),
  openings: z.array(OpeningSchema),
  windows: z.array(WindowSchema),
  balconies: z.array(z.object({ id: z.string().min(1), ...rectShape, faces: FacesSchema })),
  recesses: z.array(
    z.object({ id: z.string().min(1), kind: z.literal('cupboard'), room: z.string(), ...rectShape, faces: FacesSchema }),
  ),
  ducts: z.array(z.object({ id: z.string().min(1), outer: z.object(rectShape), inner: z.object(rectShape), closed: z.boolean().optional() })),
  columns: z.array(z.object(rectShape)),
  furniture: z.array(FurnitureSchema),
})

export const SlotSchema = z.object({
  id: z.string().regex(/^[A-Z]$/),
  type: z.string().min(1),
  origin: z.tuple([metres, metres]),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  mirrored: z.boolean(),
  side: z.enum(['front', 'back', 'left', 'right']),
})

export const BoxSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  x: metres,
  z: metres,
  w: positiveMetres,
  d: positiveMetres,
})

export const UnitTypesFileSchema = z.object({
  units: z.literal('metres'),
  walls: z.object({ external: positiveMetres, internal: positiveMetres }),
  types: z.array(UnitTypeSchema).min(1),
  floorPlate: z.object({
    width: positiveMetres,
    depth: positiveMetres,
    slots: z.array(SlotSchema).min(1),
    massing: z.array(MassingSchema.extend({ roof: z.boolean() })),
    common: z.array(BoxSchema),
    openings: z.array(z.object({ id: z.string().min(1), ...rectShape })),
    windows: z.array(z.object({ id: z.string().min(1), ...rectShape })),
  }),
})


export const UnitSchema = z.object({
  id: z.string().regex(/^\d{1,2}[A-Z][12]?$/),
  floor: z.number().int().min(1),
  position: z.string().regex(/^[A-Z]$/),
  part: z.union([z.literal(1), z.literal(2)]).optional(),
  type: z.string().min(1),
  mirrored: z.boolean(),
  facing: CompassSchema,
  carpetArea: z.number().positive().nullable(),
  verandahArea: z.number().nonnegative().nullable(),
  price: z.union([z.literal('rate'), z.null()], {
    error: 'write "rate" or null. Amounts belong in private/staff.json, because anyone can read this file',
  }),
  status: StatusSchema,
})

export const UnitsFileSchema = z.strictObject({
  sampleData: z.boolean(),
  superBuiltUpArea: z.record(z.string(), z.number().positive()),
  units: z.array(UnitSchema).min(1),
})

export type Compass = z.infer<typeof CompassSchema>
export type Status = z.infer<typeof StatusSchema>
export type RoomKind = z.infer<typeof RoomKindSchema>
export type Project = z.infer<typeof ProjectSchema>
export type Room = z.infer<typeof RoomSchema>
export type UnitType = z.infer<typeof UnitTypeSchema>
export type Furniture = z.infer<typeof FurnitureSchema>
export type Slot = z.infer<typeof SlotSchema>
export type Box = z.infer<typeof BoxSchema>
export type UnitTypesFile = z.infer<typeof UnitTypesFileSchema>
export type RawUnit = z.infer<typeof UnitSchema>
export type Unit = Omit<RawUnit, 'price'> & { price: number | 'locked' | null }
export type UnitsFile = z.infer<typeof UnitsFileSchema>
