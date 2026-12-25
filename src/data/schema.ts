/**
 * Data schemas for the three files in /data.
 *
 * The app imports only the *types* from this file (`import type`), so zod is
 * never shipped to the browser. Validation runs at build time through
 * scripts/validate-data.ts and in the Vitest suite.
 */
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

/* ------------------------------------------------------------------ project */

export const ProjectSchema = z.object({
  name: z.string().min(1),
  block: z.string().min(1),
  /** Public address of the site, e.g. "https://www.example.in" or "https://name.github.io/folder". Null until known. */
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
    /** Compass bearing in degrees (0 = north, 90 = east) that the road side of the block looks, beside flats D and E. */
    roadBearing: z.number().min(0).lt(360),
    frontRoad: z.string().nullable(),
  }),
  contacts: z.object({
    phones: z.array(phoneNumber),
    whatsapp: phoneNumber.nullable(),
    email: z.string().email().nullable(),
  }),
  leads: z.object({
    /** Where the enquiry form sends its answers (JSON by POST). Null = demo mode: nothing is sent. */
    endpoint: z.string().startsWith('https://', 'must start with https://').nullable(),
  }),
  /** Address of the booking script (bookings/Code.gs). Null = statuses come from units.json only. */
  bookings: z.object({ endpoint: z.string().startsWith('https://', 'must start with https://').nullable() }),
  /** Current booking offer, shown on available flats of one type. */
  offer: z
    .object({ show: z.boolean(), type: z.string().min(1), text: z.string().min(1), terms: z.string().min(1) })
    .nullable(),
  /** Christmas and New Year look of the 3D views: on or off, and the last day it is shown. */
  festive: z.object({ show: z.boolean(), until: z.iso.date() }),
  rera: z.object({
    number: z.string().nullable(),
    /** Last day the registration is valid (yyyy-mm-dd), as on the certificate or its latest extension. */
    validUntil: z.iso.date().nullable(),
    authority: z.string().min(1),
    website: z.string().url(),
  }),
  pricing: z.object({
    show: z.boolean(),
    currency: z.literal('INR'),
    sampleData: z.boolean(),
  }),
  /** Dotted paths of fields that are placeholders, shown as "Sample data" in the UI. */
  placeholders: z.array(z.string()),
})

/* --------------------------------------------------------------- unit types */

export const RoomSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: RoomKindSchema,
  /** Top-left corner in the type's local plan coordinates, metres. */
  x: metres,
  z: metres,
  /** Size along local x and local z, metres. */
  w: positiveMetres,
  d: positiveMetres,
  /** Clear dimensions as written on the drawing (metres), or null for un-dimensioned spaces. */
  planDims: z.tuple([positiveMetres, positiveMetres]).nullable(),
  /** Counted in carpet area (RERA carpet area excludes verandahs/balconies). */
  inCarpet: z.boolean(),
})

const rectShape = { x: metres, z: metres, w: positiveMetres, d: positiveMetres }
const FacesSchema = z.enum(['-x', '+x', '-z', '+z'])

/** Solid outline of a flat or core, as non-overlapping rectangles (a 2 BHK is L-shaped). */
export const MassingSchema = z.object({ id: z.string().min(1), ...rectShape })

/** A door: the hole through the wall, its hinge point and the two spaces it joins. */
export const DoorSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['D1', 'D2', 'D3', 'D4']),
  /** Direction the wall runs. */
  wallAxis: z.enum(['x', 'z']),
  x: metres,
  z: metres,
  w: z.number().nonnegative(),
  d: z.number().nonnegative(),
  width: positiveMetres,
  height: positiveMetres,
  hinge: z.object({ x: metres, z: metres }).nullable(),
  /** Room ids, or "common" for the shared lobby or corridor. */
  connects: z.tuple([z.string(), z.string()]),
  swingInto: z.string().nullable(),
})

/** A gap without a door between two spaces. */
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

/** Loose furniture, drawn as the plan rectangle it covers. `faces` is the way its front looks. */
export const FurnitureSchema = z.object({
  id: z.string().min(1),
  kind: z.enum([
    'bed',
    'bedside',
    'wardrobe',
    'desk',
    'chair',
    'sofa',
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
  /** Which colours or pattern, where a piece has more than one. */
  style: z.number().int().min(0).max(3).optional(),
})

export const UnitTypeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  bedrooms: z.number().int().positive(),
  bathrooms: z.number().int().positive(),
  /** Local bounding box of the flat including its external walls, metres. */
  footprint: z.object({ minX: metres, minZ: metres, maxX: metres, maxZ: metres }),
  rooms: z.array(RoomSchema).min(1),
  massing: z.array(MassingSchema).min(1),
  doors: z.array(DoorSchema).min(1),
  openings: z.array(OpeningSchema),
  windows: z.array(WindowSchema),
  /** Open front of a verandah, where the railing goes. */
  balconies: z.array(z.object({ id: z.string().min(1), ...rectShape, faces: FacesSchema })),
  /** Built-in cupboard recesses ("C.B." on the drawing). */
  recesses: z.array(
    z.object({ id: z.string().min(1), kind: z.literal('cupboard'), room: z.string(), ...rectShape, faces: FacesSchema }),
  ),
  /** Pipe ducts outside the external wall. `closed`: a smooth pier from outside, on the site photos, without an open front. */
  ducts: z.array(z.object({ id: z.string().min(1), outer: z.object(rectShape), inner: z.object(rectShape), closed: z.boolean().optional() })),
  columns: z.array(z.object(rectShape)),
  furniture: z.array(FurnitureSchema),
})

export const SlotSchema = z.object({
  id: z.string().regex(/^[A-Z]$/),
  type: z.string().min(1),
  /** World position (plan metres) of the type's local origin. */
  origin: z.tuple([metres, metres]),
  /** Rotation in degrees, applied after mirroring. */
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  /** Mirror the type across its local x axis (x → -x) before rotating. */
  mirrored: z.boolean(),
  /** Which side of the floor plate the flat's main verandah looks out of. */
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
    /** Plan size, metres: x across the building, z along it (top of the drawing = 0). */
    width: positiveMetres,
    depth: positiveMetres,
    slots: z.array(SlotSchema).min(1),
    /** Solid blocks of the lift/stair cores and corridor; `roof` ones rise above the roof. */
    massing: z.array(MassingSchema.extend({ roof: z.boolean() })),
    /** Lift lobbies, lifts, stairs and corridor: shared spaces, plan metres. */
    common: z.array(BoxSchema),
    openings: z.array(z.object({ id: z.string().min(1), ...rectShape })),
    windows: z.array(z.object({ id: z.string().min(1), ...rectShape })),
  }),
})

/* -------------------------------------------------------------------- units */

export const UnitSchema = z.object({
  /** Floor and letter, e.g. "7C". A flat divided in two is "1F1" and "1F2". */
  id: z.string().regex(/^\d{1,2}[A-Z][12]?$/),
  floor: z.number().int().min(1),
  position: z.string().regex(/^[A-Z]$/),
  /** Set when a 2BHK was divided into two 1BHK flats for its buyers: which half this is. */
  part: z.union([z.literal(1), z.literal(2)]).optional(),
  type: z.string().min(1),
  mirrored: z.boolean(),
  facing: CompassSchema,
  /** RERA carpet area in square feet, or null for "To be confirmed". */
  carpetArea: z.number().positive().nullable(),
  /** Exclusive verandah area in square feet (not part of carpet area). */
  verandahArea: z.number().nonnegative().nullable(),
  /** "rate" = has a price, which is in the locked file and shown to staff only. null = "Price on request". */
  price: z.union([z.literal('rate'), z.null()], {
    error: 'write "rate" or null. Amounts belong in private/staff.json, because anyone can read this file',
  }),
  status: StatusSchema,
})

export const UnitsFileSchema = z.strictObject({
  sampleData: z.boolean(),
  /** Super built-up area in square feet of each flat type, used only to work out prices. */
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
/** A flat as written in units.json. */
export type RawUnit = z.infer<typeof UnitSchema>
/** A flat as the site uses it. The price is 'locked' until staff give the password, null for "on request". */
export type Unit = Omit<RawUnit, 'price'> & { price: number | 'locked' | null }
export type UnitsFile = z.infer<typeof UnitsFileSchema>
