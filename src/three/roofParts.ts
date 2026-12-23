/** Builds everything on the roof slab: covering, parapet, lift and stair rooms, tanks and services. Closed building, world metres. */
import * as THREE from 'three'
import { BUILDING_HEIGHT, coreBoxes, slabParts, type WorldBox } from './layout'
import { Kit, type Finish, type Light, type V3 } from './roofKit'
import { addRing, distanceTo, outlines, pieces } from './roofOutline'

const R = BUILDING_HEIGHT
/** Finished roof surface. */
export const DECK = R + 0.045
export const PARAPET = 1.1
const EDGE = outlines(slabParts)
export const ROOMS = coreBoxes.filter((c) => c.roof).map((c) => c.box)

const WALL: Finish = { colour: '#e9e6df', rough: 0.9 }
const COPING: Finish = { colour: '#d3cfc6', rough: 0.85 }
const UPTURN: Finish = { colour: '#8f8a80', rough: 0.8 }
const VIOLET: Finish = { colour: '#43357d', rough: 0.55 }
const CONCRETE: Finish = { colour: '#c3beb4', rough: 0.9 }
const STEEL: Finish = { colour: '#a9adb0', rough: 0.38, metal: 0.8 }
const DOOR: Finish = { colour: '#58636b', rough: 0.45, metal: 0.4 }
const DARK: Finish = { colour: '#26282a', rough: 0.6 }
const PVC: Finish = { colour: '#9fa3a4', rough: 0.45 }
const TANK: Finish = { colour: '#1d1f21', rough: 0.36 }

/** Water tanks of black plastic: middle, foot, radius and height. */
export const TANKS: { x: number; z: number; y: number; r: number; h: number }[] = [1, -1].flatMap((s) => [
  { x: s * 7.0, z: -0.85, y: DECK + 0.45, r: 0.72, h: 1.55 },
  { x: s * 7.0, z: 0.85, y: DECK + 0.45, r: 0.72, h: 1.55 },
])
/** Tops of the soil and vent pipes, near the bathrooms below. */
export const VENTS: [number, number][] = [1, -1].flatMap((s) =>
  [1, -1].flatMap((t): [number, number][] => [[s * 11.4, t * 14.6], [s * 6.2, t * 12.65], [s * 4.95, t * 5.2], [s * 10.0, t * 2.4]]),
)
const DRAINS: [number, number][] = [1, -1].flatMap((s) => [1, -1].flatMap((t): [number, number][] => [[s * 11.45, t * 18.55], [s * 0.75, t * 18.55], [s * 10.1, t * 5.95]]))

const LAMPS: V3[] = [1, -1].map((t) => [ROOMS.find((r) => r.cx > 0)!.cx, R + 2.35, t * 12.4])

/** Slow, smooth unevenness from 0 to 1. */
const uneven = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 1.7 + 3 * Math.sin(z * 0.61)) + 0.25 * Math.sin(z * 2.3 + 2 * Math.sin(x * 0.83 + 1))

/** Dirt gathers where the roof meets a wall, along the foot of walls, and round the outlets. */
function clean(x: number, y: number, z: number, ny: number): number {
  const patchy = uneven(x, z)
  if (y < DECK + 0.01 && ny > 0.5) {
    const wall = distanceTo(EDGE, x, z)
    const outlet = Math.min(...DRAINS.map(([a, b]) => Math.hypot(x - a, z - b)))
    return 1 - 0.34 * Math.exp(-wall / 0.7) * (0.4 + patchy) - 0.22 * Math.exp(-outlet / 1.3) - 0.12 * patchy
  }
  if (Math.abs(ny) > 0.5 || y > R + PARAPET + 0.1) return 1
  return 1 - (y < R + 0.5 ? 0.2 : 0.07) * uneven(x * 2.1 + 5, z * 2.1)
}

const roofLight: Light = (x, y, z, ny) => {
  let lamp = 0
  for (const [a, b, c] of LAMPS) {
    const d2 = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2
    if (d2 < 60) lamp += (ny > 0.5 ? 0.9 : 0.6) / (1 + 0.6 * d2)
  }
  return [1, lamp, clean(x, y, z, ny)]
}

/** Screed, in one-metre squares, lying a little above the slab so that the two do not flicker. */
export function buildDeck(lite: boolean): THREE.BufferGeometry {
  const kit = new Kit(roofLight)
  const step = lite ? 3 : 0.9
  for (const [x0, x1, z0, z1] of pieces(slabParts))
    kit.quad([x0, DECK, z1], [x1, DECK, z1], [x1, DECK, z0], [x0, DECK, z0], { colour: '#ffffff', rough: 0.85 }, Math.ceil((x1 - x0) / step), Math.ceil((z1 - z0) / step))
  return kit.build()
}

export function buildRoof(lite: boolean): THREE.BufferGeometry {
  const kit = new Kit(roofLight)
  for (const loop of EDGE) {
    addRing(kit, loop, 0.05, 0.22, R, R + PARAPET, WALL, { skip: 'yY', step: lite ? 99 : 1.15 })
    // Coping sheds water past both faces of the wall.
    addRing(kit, loop, 0, 0.27, R + PARAPET, R + PARAPET + 0.08, COPING)
    addRing(kit, loop, 0.2, 0.3, R, DECK + 0.2, UPTURN, { skip: 'yo' })
  }
  for (const room of ROOMS) (room.cx < 0 ? addLiftRoom : addStairHead)(kit, room, lite)
  addTanks(kit, lite)
  addServices(kit, lite)
  return kit.build()
}

/** Helper for things that are mirrored at the far end of the building. */
function mirrored(kit: Kit, t: number) {
  return (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: string | Finish, skip = '') =>
    kit.box(x0, x1, y0, y1, Math.min(z0 * t, z1 * t), Math.max(z0 * t, z1 * t), look, { skip })
}

/** Steel-framed opening with slanted blades, on the side that looks along z. */
function louvre(kit: Kit, t: number, x0: number, x1: number, y0: number, y1: number, z: number, lite: boolean) {
  const box = mirrored(kit, t)
  box(x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, z - 0.02, z + 0.03, STEEL)
  box(x0, x1, y0, y1, z, z + 0.04, DARK)
  const n = lite ? 0 : Math.round((y1 - y0) / 0.11)
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.3) * (y1 - y0)) / n
    const [a, b]: [V3, V3] = [[x0, y, (z + 0.09) * t], [x1, y, (z + 0.09) * t]]
    const [c, d]: [V3, V3] = [[x1, y + 0.085, (z + 0.042) * t], [x0, y + 0.085, (z + 0.042) * t]]
    if (t > 0) kit.quad(a, b, c, d, STEEL)
    else kit.quad(b, a, d, c, STEEL)
  }
}

function door(kit: Kit, t: number, x: number, z: number, lite: boolean) {
  const box = mirrored(kit, t)
  box(x - 0.56, x + 0.56, DECK, DECK + 0.16, z, z + 0.42, CONCRETE, 'y')
  const y = DECK + 0.16
  box(x - 0.54, x + 0.54, y, y + 2.12, z - 0.02, z + 0.035, STEEL)
  box(x - 0.47, x + 0.47, y + 0.02, y + 2.05, z, z + 0.055, DOOR)
  if (lite) return
  for (const [a, b] of [[0.18, 0.95], [1.1, 1.88]] as const) box(x - 0.36, x + 0.36, y + a, y + b, z, z + 0.068, { ...DOOR, colour: '#4d575e' })
  box(x + 0.34, x + 0.39, y + 0.98, y + 1.12, z, z + 0.11, STEEL)
}

/** Machine room over the lift, with the concrete water tank on top, framed in violet like the fronts in the colour scheme. */
function addLiftRoom(kit: Kit, room: WorldBox, lite: boolean) {
  const t = Math.sign(room.cz)
  const box = mirrored(kit, t)
  const [x0, x1] = [room.cx - room.w / 2, room.cx + room.w / 2]
  const [z0, z1] = [Math.abs(room.cz) - room.d / 2, Math.abs(room.cz) + room.d / 2]
  const top = R + 2.9
  box(x0, x1, R, top, z0, z1, WALL, 'y')
  box(x0 - 0.012, x1 + 0.012, R, DECK + 0.2, z0 - 0.012, z1 + 0.012, UPTURN, 'y')
  box(x0 - 0.16, x1 + 0.16, top, top + 0.16, z0 - 0.16, z1 + 0.16, COPING)
  // Tank on short walls, so that its underside can be reached.
  for (const x of [x0 + 0.25, room.cx, x1 - 0.25]) box(x - 0.12, x + 0.12, top + 0.16, top + 0.62, z0 + 0.12, z1 - 0.12, CONCRETE, 'yY')
  const [low, high] = [top + 0.62, top + 2.3]
  box(x0, x1, low, high, z0, z1, WALL)
  box(x0 - 0.1, x1 + 0.1, high, high + 0.12, z0 - 0.1, z1 + 0.1, COPING)
  for (const s of [-1, 1]) box(room.cx + s * 0.8 - 0.33, room.cx + s * 0.8 + 0.33, high + 0.12, high + 0.24, z0 + 0.5, z0 + 1.16, CONCRETE, 'y')

  // Two violet fins joined over the top.
  const F = 0.42
  const out = z1 + 0.3
  for (const [a, b] of [[x0 - 0.02, x0 + F], [x1 - F, x1 + 0.02]] as const) box(a, b, R, high + 0.55, z1 - 0.05, out, VIOLET, 'y')
  box(x0 + F, x1 - F, high + 0.13, high + 0.55, z1 - 0.05, out, VIOLET)

  door(kit, t, room.cx - 0.55, z1, lite)
  louvre(kit, t, room.cx + 0.3, room.cx + 1.05, R + 1.35, R + 2.15, z1, lite)
  louvre(kit, t, room.cx - 0.9, room.cx + 0.9, R + 1.5, R + 2.3, z0 - 0.09, lite)
  if (lite) return

  // Ladder up the outer side, with hoops held off the wall.
  const lx = x0 - 0.17
  const lz = (z0 + 0.8) * t
  for (const s of [-0.2, 0.2]) kit.pipe([lx, DECK + 0.3, lz + s], [lx, high + 0.95, lz + s], 0.02, STEEL, { sides: 6 })
  for (let y = DECK + 0.55; y < high + 0.2; y += 0.3) kit.pipe([lx, y, lz - 0.2], [lx, y, lz + 0.2], 0.013, STEEL, { sides: 5 })
  // Feed and overflow pipes on the side towards the stairs.
  for (const [k, r] of [[0.5, 0.045], [0.72, 0.03], [0.94, 0.03]] as const) {
    const z = (z1 - k) * t
    kit.pipe([x1 + 0.09, DECK, z], [x1 + 0.09, low + 0.25, z], r, k > 0.6 ? STEEL : PVC, { sides: 8 })
    kit.pipe([x1 + 0.09, low + 0.25, z], [x1 - 0.05, low + 0.25, z], r, k > 0.6 ? STEEL : PVC, { sides: 8 })
  }
  // Lightning rod, its strip leading down to the roof.
  const rod: V3 = [room.cx, high + 0.12, (z0 + 0.3) * t]
  kit.pipe(rod, [rod[0], rod[1] + 2.6, rod[2]], 0.028, STEEL, { sides: 6, r2: 0.012 })
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4
    kit.pipe([rod[0], rod[1] + 2.45, rod[2]], [rod[0] + Math.cos(a) * 0.17, rod[1] + 2.72, rod[2] + Math.sin(a) * 0.17], 0.009, STEEL, { sides: 4 })
  }
  box(room.cx - 0.02, room.cx + 0.02, DECK, high + 0.13, z0 - 0.115, z0 - 0.1, { colour: '#8a5f3c', rough: 0.5, metal: 0.7 })
}

/** Top of the stairs: a door out to the roof under a small canopy. */
function addStairHead(kit: Kit, room: WorldBox, lite: boolean) {
  const t = Math.sign(room.cz)
  const box = mirrored(kit, t)
  const [x0, x1] = [room.cx - room.w / 2, room.cx + room.w / 2]
  const [z0, z1] = [Math.abs(room.cz) - room.d / 2, Math.abs(room.cz) + room.d / 2]
  const top = R + 2.75
  // Cut up small, so that the lamp by the door makes a pool of light and not a bright wall.
  kit.box(x0, x1, R, top, Math.min(z0 * t, z1 * t), Math.max(z0 * t, z1 * t), WALL, { step: lite ? 1.9 : 0.7, skip: 'yY' })
  box(x0 - 0.012, x1 + 0.012, R, DECK + 0.2, z0 - 0.012, z1 + 0.012, UPTURN, 'y')
  box(x0 - 0.14, x1 + 0.14, top, top + 0.14, z0 - 0.14, z1 + 0.14, COPING)
  // Its own low parapet.
  const ring: [number, number][] = [[x0, room.cz - room.d / 2], [x1, room.cz - room.d / 2], [x1, room.cz + room.d / 2], [x0, room.cz + room.d / 2]]
  addRing(kit, ring, 0, 0.13, top + 0.14, top + 0.62, WALL, { skip: 'yY' })
  addRing(kit, ring, -0.04, 0.17, top + 0.62, top + 0.69, COPING)
  // Violet band round the head of the walls.
  addRing(kit, ring, -0.025, 0.1, top - 0.42, top - 0.04, VIOLET, { skip: 'i' })

  door(kit, t, room.cx, z1, lite)
  box(room.cx - 0.8, room.cx + 0.8, R + 2.42, R + 2.52, z1, z1 + 0.85, COPING)
  const [lx, ly, lz] = [room.cx, R + 2.35, z1]
  box(lx - 0.13, lx + 0.13, ly - 0.05, ly + 0.05, lz, lz + 0.1, { colour: '#f7f1e2', rough: 0.4, glow: 4 })
  // Stair window on the open side, with a small shade.
  const zs = [room.cz - 0.75, room.cz + 0.75] as const
  kit.box(x1 - 0.02, x1 + 0.03, R + 1.05, R + 2.05, zs[0], zs[1], STEEL)
  for (const s of [-1, 1]) kit.box(x1, x1 + 0.038, R + 1.12, R + 1.98, room.cz + s * 0.36 - 0.32, room.cz + s * 0.36 + 0.32, { colour: '#12181c', rough: 0.05 })
  kit.box(x1, x1 + 0.4, R + 2.14, R + 2.22, zs[0] - 0.12, zs[1] + 0.12, COPING)
}

function addTanks(kit: Kit, lite: boolean) {
  const sides = lite ? 12 : 28
  for (const s of [1, -1]) {
    const x = s * 7
    kit.box(x - 0.95, x + 0.95, R, DECK + 0.45, -1.8, 1.8, CONCRETE, { skip: 'y' })
    if (!lite) kit.box(x - 1.0, x + 1.0, DECK + 0.37, DECK + 0.452, -1.85, 1.85, COPING)
  }
  for (const k of TANKS) {
    // Moulded in rings, with a domed shoulder and a screw lid.
    const n = lite ? 1 : 5
    const body = k.h * 0.8
    for (let i = 0; i < n; i++) {
      const [a, b] = [k.y + 0.008 + (i * body) / n, k.y + 0.008 + ((i + 1) * body) / n]
      kit.pipe([k.x, a, k.z], [k.x, b - (lite ? 0 : 0.05), k.z], k.r, TANK, { sides })
      if (!lite) {
        kit.pipe([k.x, b - 0.05, k.z], [k.x, b - 0.025, k.z], k.r, TANK, { sides, r2: k.r * 0.965 })
        kit.pipe([k.x, b - 0.025, k.z], [k.x, b, k.z], k.r * 0.965, TANK, { sides, r2: k.r })
      }
    }
    const dome: [number, number][] = [[1, 0], [0.93, 0.35], [0.72, 0.68], [0.42, 0.88], [0.3, 0.92]]
    const [y, rise] = [k.y + 0.008 + body, k.h * 0.17]
    kit.sheet(
      dome.map(([r, up]) => Array.from({ length: sides + 1 }, (_, i): V3 => {
        const a = (-i * Math.PI * 2) / sides
        return [k.x + Math.cos(a) * r * k.r, y + up * rise, k.z + Math.sin(a) * r * k.r]
      })),
      TANK,
    )
    kit.pipe([k.x, y + rise * 0.85, k.z], [k.x, y + rise * 0.92 + 0.07, k.z], k.r * 0.31, TANK, { sides, lid: true })
    if (lite) continue
    const out = Math.sign(k.x)
    kit.pipe([k.x - out * k.r * 0.9, k.y + 0.16, k.z], [k.x - out * 1.2, k.y + 0.16, k.z], 0.03, STEEL, { sides: 8 })
    kit.pipe([k.x - out * 1.2, k.y + 0.16, k.z], [k.x - out * 1.2, DECK + 0.14, k.z], 0.03, STEEL, { sides: 8 })
    kit.pipe([k.x - out * 1.12, k.y + 0.24, k.z], [k.x - out * 1.12, k.y + 0.3, k.z], 0.05, { colour: '#a8322a', rough: 0.45 }, { sides: 8, lid: true })
  }
}

function addServices(kit: Kit, lite: boolean) {
  const sides = lite ? 6 : 10
  for (const [x, z] of VENTS) {
    kit.pipe([x, R, z], [x, DECK + 1.3, z], 0.055, PVC, { sides })
    kit.pipe([x, DECK + 1.36, z], [x, DECK + 1.44, z], 0.1, PVC, { sides, r2: 0.03, lid: true })
    if (!lite) kit.pipe([x, DECK, z], [x, DECK + 0.1, z], 0.1, UPTURN, { sides, r2: 0.06 })
  }
  for (const [x, z] of DRAINS) {
    kit.box(x - 0.17, x + 0.17, DECK, DECK + 0.015, z - 0.17, z + 0.17, UPTURN, { skip: 'y' })
    kit.box(x - 0.12, x + 0.12, DECK, DECK + 0.03, z - 0.12, z + 0.12, DARK, { skip: 'y' })
  }
  if (lite) return
  // Water mains on low blocks, from the lift room past the tanks to the far end.
  const y = DECK + 0.14
  for (const [s, off, r] of [[1, 0, 0.032], [-1, 0, 0.032], [-1, 0.14, 0.024]] as const) {
    const x = s * (5.8 - off)
    kit.pipe([x, y, -6.0], [x, y, 6.0], r, STEEL, { sides: 8 })
    for (let z = -5.6; z < 6; z += 1.6) kit.box(x - 0.1, x + 0.1, DECK, y - r + 0.004, z - 0.06, z + 0.06, CONCRETE, { skip: 'y' })
    // Over the inner edge and down to the flats.
    for (const t of [1, -1]) kit.pipe([x, y, t * 6.0], [x, DECK - 0.02, t * 6.0], r, STEEL, { sides: 8 })
  }
  // The branch from each concrete tank down to the wing roof.
  for (const t of [1, -1]) {
    kit.pipe([-0.95, y, t * 11.4], [-0.95, y, t * 17.6], 0.032, STEEL, { sides: 8 })
    for (let z = 12.4; z < 17.6; z += 1.7) kit.box(-1.05, -0.85, DECK, y - 0.028, t * z - 0.06, t * z + 0.06, CONCRETE, { skip: 'y' })
    kit.pipe([-0.95, y, t * 17.6], [-0.95, DECK - 0.02, t * 17.6], 0.032, STEEL, { sides: 8 })
  }
}

/** For the tests: how far a point on the roof is from its edge. */
export const fromEdge = (x: number, z: number) => distanceTo(EDGE, x, z)
